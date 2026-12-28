package br.uerj.connect.service

import br.uerj.connect.controller.CategoriaController
import br.uerj.connect.dto.CategoriaRequest
import br.uerj.connect.exception.AcessoNegadoException
import br.uerj.connect.exception.ConflitoException
import br.uerj.connect.exception.GlobalExceptionHandler
import br.uerj.connect.model.Categoria
import br.uerj.connect.model.Topico
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.CategoriaRepository
import br.uerj.connect.repository.TopicoRepository
import br.uerj.connect.repository.UsuarioRepository
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import kotlin.test.assertEquals

// Usa um banco H2 em memória: o banco real e o data.sql não são acessados.
@DataJpaTest(
    properties = [
        "spring.sql.init.mode=never",
        "spring.jpa.hibernate.ddl-auto=create-drop"
    ]
)
@Import(CategoriaService::class)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class CategoriaServiceTest @Autowired constructor(
    private val categoriaService: CategoriaService,
    private val categoriaRepository: CategoriaRepository,
    private val topicoRepository: TopicoRepository,
    private val usuarioRepository: UsuarioRepository
) {

    private lateinit var moderador: Usuario
    private lateinit var aluno: Usuario
    private lateinit var geral: Categoria

    @BeforeEach
    fun preparar() {
        moderador = criarUsuario("mod", "001", "MODERADOR")
        aluno = criarUsuario("aluno", "002", "ALUNO")
        geral = categoriaRepository.save(Categoria(nome = "Geral", descricao = "Assuntos gerais"))
    }

    @AfterEach
    fun limpar() {
        topicoRepository.deleteAll()
        categoriaRepository.deleteAll()
        usuarioRepository.deleteAll()
    }

    @Test
    fun `moderador cria edita e exclui`() {
        val criada = categoriaService.criar(moderador.id, CategoriaRequest(" Eventos ", " Palestras ", "#aabbcc"))
        assertEquals("Eventos", criada.nome)
        assertEquals("Palestras", criada.descricao)
        assertEquals("#AABBCC", criada.cor)

        // Manter o próprio nome, mudando só maiúsculas, não conta como repetição
        val editada = categoriaService.atualizar(
            criada.id, moderador.id, CategoriaRequest("EVENTOS", "Semanas acadêmicas", "#000000")
        )
        assertEquals(criada.id, editada.id)
        assertEquals(listOf("Geral", "EVENTOS"), categoriaService.listarTodas().map { it.nome })

        categoriaService.excluir(criada.id, moderador.id)
        assertEquals(listOf("Geral"), categoriaService.listarTodas().map { it.nome })
    }

    @Test
    fun `aluno nao cria edita nem exclui`() {
        assertThrows<AcessoNegadoException> { categoriaService.criar(aluno.id, pedido("Eventos")) }
        assertThrows<AcessoNegadoException> { categoriaService.atualizar(geral.id, aluno.id, pedido("Outra")) }
        assertThrows<AcessoNegadoException> { categoriaService.excluir(geral.id, aluno.id) }
        assertEquals(listOf("Geral"), categoriaService.listarTodas().map { it.nome })
    }

    @Test
    fun `nome e unico sem diferenciar maiusculas`() {
        assertThrows<ConflitoException> { categoriaService.criar(moderador.id, pedido(" gERAL ")) }

        val eventos = categoriaService.criar(moderador.id, pedido("Eventos"))
        assertThrows<ConflitoException> { categoriaService.atualizar(eventos.id, moderador.id, pedido("geral")) }
    }

    @Test
    fun `categoria com topicos e a unica categoria nao sao excluidas`() {
        val unica = assertThrows<ConflitoException> { categoriaService.excluir(geral.id, moderador.id) }
        assertEquals("Não é possível excluir a única categoria do fórum.", unica.message)

        categoriaService.criar(moderador.id, pedido("Eventos"))
        topicoRepository.save(Topico(titulo = "Tópico", conteudo = "Texto", autor = aluno, categoria = geral))

        val emUso = assertThrows<ConflitoException> { categoriaService.excluir(geral.id, moderador.id) }
        assertEquals("A categoria \"Geral\" tem tópicos publicados e não pode ser excluída.", emUso.message)
        assertEquals(2, categoriaRepository.count())
    }

    @Test
    fun `rotas respondem com os codigos corretos`() {
        val mvc = MockMvcBuilders.standaloneSetup(CategoriaController(categoriaService))
            .setControllerAdvice(GlobalExceptionHandler())
            .build()
        val valido = """{"nome":"Eventos","descricao":"Palestras","cor":"#112233"}"""
        fun criar(usuario: Usuario, corpo: String) = mvc.perform(
            post("/api/categorias").param("solicitanteId", usuario.id.toString())
                .contentType(MediaType.APPLICATION_JSON).content(corpo)
        )

        // Categoria antiga, sem cor gravada, recebe a cor padrão
        mvc.perform(get("/api/categorias")).andExpect(status().isOk)
            .andExpect(jsonPath("$[0].cor").value(Categoria.COR_PADRAO))

        criar(aluno, valido).andExpect(status().isForbidden)
        criar(moderador, valido).andExpect(status().isCreated)
        criar(moderador, valido).andExpect(status().isConflict)
            .andExpect(jsonPath("$.message").value("Já existe uma categoria com o nome \"Eventos\"."))

        val invalidos = listOf(
            """{"nome":" ","descricao":"Palestras","cor":"#112233"}""",
            """{"nome":"Outra","descricao":" ","cor":"#112233"}""",
            """{"nome":"Outra","descricao":"Palestras","cor":"vermelho"}""",
            """{"nome":"Outra","descricao":"Palestras"}"""
        )
        invalidos.forEach { criar(moderador, it).andExpect(status().isBadRequest) }

        mvc.perform(
            put("/api/categorias/${geral.id}").param("solicitanteId", moderador.id.toString())
                .contentType(MediaType.APPLICATION_JSON).content("""{"nome":"Geral 2","descricao":"x","cor":"#112233"}""")
        ).andExpect(status().isOk).andExpect(jsonPath("$.nome").value("Geral 2"))
        mvc.perform(delete("/api/categorias/${geral.id}").param("solicitanteId", moderador.id.toString()))
            .andExpect(status().isNoContent)
    }

    private fun pedido(nome: String) = CategoriaRequest(nome, "Descrição", "#112233")

    private fun criarUsuario(nome: String, matricula: String, role: String) = usuarioRepository.save(
        Usuario(
            nome = nome,
            email = "$nome@exemplo.com",
            matricula = matricula,
            senhaHash = "hash",
            curso = "Computação",
            role = role
        )
    )
}
