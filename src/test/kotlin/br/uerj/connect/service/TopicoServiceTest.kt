package br.uerj.connect.service

import br.uerj.connect.controller.TopicoController
import br.uerj.connect.exception.GlobalExceptionHandler
import br.uerj.connect.model.Categoria
import br.uerj.connect.model.Comentario
import br.uerj.connect.model.Topico
import br.uerj.connect.model.TopicoCurtida
import br.uerj.connect.model.TopicoSalvo
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.CategoriaRepository
import br.uerj.connect.repository.ComentarioRepository
import br.uerj.connect.repository.TopicoCurtidaRepository
import br.uerj.connect.repository.TopicoRepository
import br.uerj.connect.repository.TopicoSalvoRepository
import br.uerj.connect.repository.UsuarioRepository
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.context.annotation.Import
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.util.concurrent.Callable
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

// Usa um banco H2 em memória: o banco real e o data.sql não são acessados.
// Sem transação em volta do teste, cada chamada ao serviço é confirmada no banco, como na aplicação.
@DataJpaTest(
    properties = [
        "spring.sql.init.mode=never",
        "spring.jpa.hibernate.ddl-auto=create-drop"
    ]
)
@Import(TopicoService::class)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class TopicoServiceTest @Autowired constructor(
    private val topicoService: TopicoService,
    private val topicoRepository: TopicoRepository,
    private val usuarioRepository: UsuarioRepository,
    private val categoriaRepository: CategoriaRepository,
    private val comentarioRepository: ComentarioRepository,
    private val curtidaRepository: TopicoCurtidaRepository,
    private val salvoRepository: TopicoSalvoRepository
) {

    private lateinit var ana: Usuario
    private lateinit var bruno: Usuario
    private lateinit var categoria: Categoria
    private lateinit var topico: Topico

    @BeforeEach
    fun preparar() {
        ana = criarUsuario("ana", "001")
        bruno = criarUsuario("bruno", "002")
        categoria = categoriaRepository.save(Categoria(nome = "Geral", descricao = "Geral"))
        topico = criarTopico("Primeiro tópico")
    }

    @AfterEach
    fun limpar() {
        curtidaRepository.deleteAll()
        salvoRepository.deleteAll()
        comentarioRepository.deleteAll()
        topicoRepository.deleteAll()
        categoriaRepository.deleteAll()
        usuarioRepository.deleteAll()
    }

    @Test
    fun `curtir alterna o estado e o total`() {
        val curtido = topicoService.alternarCurtida(topico.id, ana.id)
        assertTrue(curtido.curtido)
        assertEquals(1, curtido.votos)

        val descurtido = topicoService.alternarCurtida(topico.id, ana.id)
        assertFalse(descurtido.curtido)
        assertEquals(0, descurtido.votos)
        assertEquals(0, curtidaRepository.count())
    }

    @Test
    fun `salvar alterna o estado sem mudar as curtidas`() {
        topicoService.alternarCurtida(topico.id, ana.id)

        val salvo = topicoService.alternarSalvamento(topico.id, ana.id)
        assertTrue(salvo.salvo)
        assertTrue(salvo.curtido)
        assertEquals(1, salvo.votos)

        assertFalse(topicoService.alternarSalvamento(topico.id, ana.id).salvo)
        assertEquals(0, salvoRepository.count())
    }

    @Test
    fun `curtidas e salvos de um usuario nao aparecem para outro`() {
        topicoService.alternarCurtida(topico.id, ana.id)
        topicoService.alternarSalvamento(topico.id, ana.id)

        val paraAna = topicoService.listarTodos(ana.id).single()
        assertTrue(paraAna.curtido)
        assertTrue(paraAna.salvo)

        val paraBruno = topicoService.listarTodos(bruno.id).single()
        assertFalse(paraBruno.curtido)
        assertFalse(paraBruno.salvo)
        assertEquals(1, paraBruno.votos)
        assertTrue(topicoService.listarSalvos(bruno.id).isEmpty())

        assertEquals(2, topicoService.alternarCurtida(topico.id, bruno.id).votos)
    }

    @Test
    fun `salvos sao listados do mais recente ao mais antigo`() {
        val segundo = criarTopico("Segundo tópico")
        val agora = java.time.LocalDateTime.now()
        salvoRepository.save(TopicoSalvo(usuario = ana, topico = segundo, dataSalvamento = agora.minusDays(1)))
        salvoRepository.save(TopicoSalvo(usuario = ana, topico = topico, dataSalvamento = agora))

        assertEquals(listOf(topico.id, segundo.id), topicoService.listarSalvos(ana.id).map { it.id })
    }

    @Test
    fun `banco recusa curtida e salvamento repetidos`() {
        curtidaRepository.saveAndFlush(TopicoCurtida(usuario = ana, topico = topico))
        assertThrows<DataIntegrityViolationException> {
            curtidaRepository.saveAndFlush(TopicoCurtida(usuario = ana, topico = topico))
        }

        salvoRepository.saveAndFlush(TopicoSalvo(usuario = ana, topico = topico))
        assertThrows<DataIntegrityViolationException> {
            salvoRepository.saveAndFlush(TopicoSalvo(usuario = ana, topico = topico))
        }
    }

    @Test
    fun `cliques simultaneos do mesmo usuario nao causam erro`() {
        // Número ímpar de cliques: o tópico deve terminar curtido uma única vez
        executarJuntos(List(9) { { topicoService.alternarCurtida(topico.id, ana.id) } })

        assertEquals(1, curtidaRepository.countByTopicoId(topico.id))
        assertEquals(1, topicoRepository.findById(topico.id).get().votos)
    }

    @Test
    fun `curtidas simultaneas de usuarios diferentes sao todas contadas`() {
        val usuarios = (1..8).map { criarUsuario("aluno$it", "10$it") }
        executarJuntos(usuarios.map { u -> { topicoService.alternarCurtida(topico.id, u.id) } })

        assertEquals(8, curtidaRepository.countByTopicoId(topico.id))
        assertEquals(8, topicoRepository.findById(topico.id).get().votos)
    }

    @Test
    fun `excluir topico remove curtidas salvos e comentarios apenas dele`() {
        val outro = criarTopico("Outro tópico")
        for (t in listOf(topico, outro)) {
            topicoService.alternarCurtida(t.id, bruno.id)
            topicoService.alternarSalvamento(t.id, bruno.id)
            comentarioRepository.save(Comentario(conteudo = "Comentário", topico = t, usuario = bruno))
        }

        topicoService.deletarTopico(topico.id, ana.id)

        assertEquals(listOf(outro.id), topicoRepository.findAll().map { it.id })
        assertEquals(1, curtidaRepository.count())
        assertEquals(1, salvoRepository.count())
        assertEquals(1, comentarioRepository.count())
    }

    @Test
    fun `topico ou usuario inexistente gera mensagem clara`() {
        val semTopico = assertThrows<IllegalArgumentException> { topicoService.alternarCurtida(-1, ana.id) }
        assertEquals("Tópico não encontrado.", semTopico.message)

        val semUsuario = assertThrows<IllegalArgumentException> { topicoService.alternarSalvamento(topico.id, -1) }
        assertEquals("Usuário não encontrado.", semUsuario.message)
    }

    @Test
    fun `rotas de curtir salvar e listar salvos respondem`() {
        val mvc: MockMvc = MockMvcBuilders.standaloneSetup(TopicoController(topicoService))
            .setControllerAdvice(GlobalExceptionHandler())
            .build()
        val usuarioId = ana.id.toString()

        mvc.perform(post("/api/topicos/${topico.id}/curtir").param("usuarioId", usuarioId))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.curtido").value(true))
            .andExpect(jsonPath("$.votos").value(1))

        mvc.perform(post("/api/topicos/${topico.id}/salvar").param("usuarioId", usuarioId))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$.salvo").value(true))

        mvc.perform(get("/api/topicos/salvos").param("usuarioId", usuarioId))
            .andExpect(status().isOk)
            .andExpect(jsonPath("$[0].id").value(topico.id))

        mvc.perform(post("/api/topicos/999999/curtir").param("usuarioId", usuarioId))
            .andExpect(status().isBadRequest)
    }

    private fun executarJuntos(acoes: List<() -> Any>) {
        val executor = Executors.newFixedThreadPool(acoes.size)
        try {
            val largada = CountDownLatch(1)
            val tarefas = acoes.map { acao ->
                executor.submit(Callable {
                    largada.await()
                    acao()
                })
            }
            largada.countDown()
            tarefas.forEach { it.get(30, TimeUnit.SECONDS) }
        } finally {
            executor.shutdownNow()
        }
    }

    private fun criarUsuario(nome: String, matricula: String) = usuarioRepository.save(
        Usuario(
            nome = nome,
            email = "$nome@exemplo.com",
            matricula = matricula,
            senhaHash = "hash",
            curso = "Ciência da Computação"
        )
    )

    private fun criarTopico(titulo: String) = topicoRepository.save(
        Topico(titulo = titulo, conteudo = "Conteúdo", autor = ana, categoria = categoria)
    )
}
