package br.uerj.connect.service

import br.uerj.connect.controller.AvisoController
import br.uerj.connect.dto.AvisoRequest
import br.uerj.connect.exception.AcessoNegadoException
import br.uerj.connect.exception.GlobalExceptionHandler
import br.uerj.connect.model.Aviso
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.AvisoRepository
import br.uerj.connect.repository.UsuarioRepository
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDateTime
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

// Usa um banco H2 em memória: o banco real e o data.sql não são acessados.
@DataJpaTest(
    properties = [
        "spring.sql.init.mode=never",
        "spring.jpa.hibernate.ddl-auto=create-drop"
    ]
)
@Import(AvisoService::class)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class AvisoServiceTest @Autowired constructor(
    private val avisoService: AvisoService,
    private val avisoRepository: AvisoRepository,
    private val usuarioRepository: UsuarioRepository
) {

    private lateinit var moderador: Usuario
    private lateinit var aluno: Usuario

    @BeforeEach
    fun preparar() {
        avisoRepository.deleteAll()
        moderador = criarUsuario("Marta", "001", "MODERADOR")
        aluno = criarUsuario("Aluno", "002", "ALUNO")
    }

    @AfterEach
    fun limpar() {
        avisoRepository.deleteAll()
        usuarioRepository.deleteAll()
    }

    @Test
    fun `destacados vem primeiro e cada grupo segue do mais novo ao mais antigo`() {
        val agora = LocalDateTime.now()
        salvar("comum antigo", agora.minusDays(4), false)
        salvar("destaque antigo", agora.minusDays(3), true)
        salvar("comum novo", agora, false)
        salvar("destaque novo", agora.minusDays(1), true)

        assertEquals(
            listOf("destaque novo", "destaque antigo", "comum novo", "comum antigo"),
            avisoService.listarTodos().map { it.titulo }
        )
    }

    @Test
    fun `aviso guarda quem publicou e acompanha a mudanca de nome`() {
        val criado = avisoService.criar(moderador.id, AvisoRequest("Título", "Texto", destaque = true))
        assertTrue(criado.destaque)
        assertEquals(moderador.id, criado.autorId)
        assertEquals("Marta", criado.autorNome)

        usuarioRepository.save(moderador.copy(nome = "Marta Souza"))
        assertEquals("Marta Souza", avisoService.listarTodos().single().autorNome)
    }

    @Test
    fun `edicao muda o destaque e mantem o autor`() {
        val outro = criarUsuario("Outro", "003", "MODERADOR")
        val criado = avisoService.criar(moderador.id, AvisoRequest("Título", "Texto", destaque = true))

        val editado = avisoService.atualizar(criado.id, outro.id, AvisoRequest("Título 2", "Texto", destaque = false))
        assertFalse(editado.destaque)
        assertEquals(moderador.id, editado.autorId)
        assertEquals("Marta", editado.autorNome)
    }

    @Test
    fun `aviso sem autor relacionado mantem o nome gravado`() {
        val antigo = salvar("Antigo", LocalDateTime.now(), false)

        val listado = avisoService.listarTodos().single()
        assertEquals("Coordenação UERJ-ZO", listado.autorNome)
        assertNull(listado.autorId)

        val editado = avisoService.atualizar(antigo.id, moderador.id, AvisoRequest("Antigo", "Texto", destaque = true))
        assertTrue(editado.destaque)
        assertEquals("Coordenação UERJ-ZO", editado.autorNome)
        assertNull(editado.autorId)
    }

    @Test
    fun `aluno nao cria edita nem exclui avisos`() {
        val aviso = salvar("Aviso", LocalDateTime.now(), false)
        val pedido = AvisoRequest("Alterado", "Texto", destaque = true)

        assertThrows<AcessoNegadoException> { avisoService.criar(aluno.id, pedido) }
        assertThrows<AcessoNegadoException> { avisoService.atualizar(aviso.id, aluno.id, pedido) }
        assertThrows<AcessoNegadoException> { avisoService.deletar(aviso.id, aluno.id) }
        assertEquals("Aviso", avisoService.listarTodos().single().titulo)
    }

    @Test
    fun `rota de criacao aceita destaque opcional e responde 403 ao aluno`() {
        val mvc = MockMvcBuilders.standaloneSetup(AvisoController(avisoService))
            .setControllerAdvice(GlobalExceptionHandler())
            .build()
        fun criar(usuario: Usuario, corpo: String) = mvc.perform(
            post("/api/avisos").param("solicitanteId", usuario.id.toString())
                .contentType(MediaType.APPLICATION_JSON).content(corpo)
        )

        criar(moderador, """{"titulo":"A","conteudo":"B"}""")
            .andExpect(status().isOk).andExpect(jsonPath("$.destaque").value(false))
        criar(moderador, """{"titulo":"A","conteudo":"B","destaque":true}""")
            .andExpect(status().isOk).andExpect(jsonPath("$.destaque").value(true))
        criar(aluno, """{"titulo":"A","conteudo":"B"}""").andExpect(status().isForbidden)
            .andExpect(jsonPath("$.message").value("Apenas moderadores podem gerenciar avisos."))
    }

    private fun salvar(titulo: String, data: LocalDateTime, destaque: Boolean) = avisoRepository.save(
        Aviso(
            titulo = titulo,
            conteudo = "Texto",
            autorNome = "Coordenação UERJ-ZO",
            destaque = destaque,
            dataCriacao = data
        )
    )

    private fun criarUsuario(nome: String, matricula: String, role: String) = usuarioRepository.save(
        Usuario(
            nome = nome,
            email = "$matricula@exemplo.com",
            matricula = matricula,
            senhaHash = "hash",
            curso = "Computação",
            role = role
        )
    )
}
