package br.uerj.connect.service

import br.uerj.connect.comoUsuario
import br.uerj.connect.controller.CardapioRuController
import br.uerj.connect.criarMvc
import br.uerj.connect.dto.AtualizarRefeicaoRequest
import br.uerj.connect.exception.AcessoNegadoException
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.CardapioRuRepository
import br.uerj.connect.repository.UsuarioRepository
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDateTime
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

// Usa um banco H2 em memória: o banco real e o data.sql não são acessados.
@DataJpaTest(
    properties = [
        "spring.sql.init.mode=never",
        "spring.jpa.hibernate.ddl-auto=create-drop"
    ]
)
@Import(CardapioRuService::class, PermissaoService::class)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class CardapioRuServiceTest @Autowired constructor(
    private val cardapioService: CardapioRuService,
    private val cardapioRepository: CardapioRuRepository,
    private val usuarioRepository: UsuarioRepository
) {

    private lateinit var moderador: Usuario
    private lateinit var aluno: Usuario

    // Cada teste parte do cardápio inicial, sem data real, como nos registros antigos
    @BeforeEach
    fun preparar() {
        cardapioRepository.deleteAll()
        cardapioService.initData()
        moderador = criarUsuario("Marta", "001", "MODERADOR")
        aluno = criarUsuario("Aluno", "002", "ALUNO")
    }

    @AfterEach
    fun limpar() {
        cardapioRepository.deleteAll()
        usuarioRepository.deleteAll()
    }

    @Test
    fun `registro antigo nao apresenta texto como data`() {
        val semana = cardapioService.listarSemana()

        assertEquals(listOf(1, 2, 3, 4, 5), semana.map { it.order })
        semana.forEach { assertNull(it.lastUpdatedAt) }
        assertEquals("Moderação Acadêmica ZO", semana[1].lastUpdatedBy)
    }

    @Test
    fun `atualizacao grava todos os itens com data e moderador do servidor`() {
        val antes = LocalDateTime.now().minusSeconds(1)
        val segunda = cardapioService.listarSemana().first()

        cardapioService.atualizarRefeicao(segunda.id, moderador.id, pedido("lunch"))

        val semana = cardapioService.listarSemana()
        val atualizada = semana.first()
        assertEquals("Prato", atualizada.lunch.mainDish)
        assertEquals("Vegetariano", atualizada.lunch.veganOption)
        assertEquals("Guarnição", atualizada.lunch.garnish)
        assertEquals("Arroz e feijão", atualizada.lunch.sideDishes)
        assertEquals("Alface", atualizada.lunch.salad)
        assertEquals("Fruta", atualizada.lunch.dessert)
        assertEquals(segunda.dinner, atualizada.dinner)
        assertEquals("Marta", atualizada.lastUpdatedBy)
        assertTrue(assertNotNull(atualizada.lastUpdatedAt) in antes..LocalDateTime.now().plusSeconds(1))
        assertNull(semana[1].lastUpdatedAt)

        cardapioService.atualizarRefeicao(segunda.id, moderador.id, pedido("dinner"))
        assertEquals("Alface", cardapioService.listarSemana().first().dinner.salad)
    }

    @Test
    fun `cardapio inicial comeca sem confirmacoes`() {
        val semana = cardapioService.listarSemana()
        assertEquals(listOf(0, 0, 0, 0, 0), semana.map { it.confirmations })

        cardapioService.confirmarCardapio(semana.first().id)

        assertEquals(listOf(1, 0, 0, 0, 0), cardapioService.listarSemana().map { it.confirmations })
    }

    @Test
    fun `confirmar o cardapio nao muda data nem autor`() {
        val segunda = cardapioService.listarSemana().first()
        val atualizada = cardapioService.atualizarRefeicao(segunda.id, moderador.id, pedido("lunch"))

        val confirmada = cardapioService.confirmarCardapio(segunda.id)
        assertEquals(atualizada.confirmations + 1, confirmada.confirmations)

        val listada = cardapioService.listarSemana().first()
        assertNotNull(listada.lastUpdatedAt)
        assertEquals("Marta", listada.lastUpdatedBy)
    }

    @Test
    fun `aluno nao altera o cardapio`() {
        val segunda = cardapioService.listarSemana().first()

        assertThrows<AcessoNegadoException> {
            cardapioService.atualizarRefeicao(segunda.id, aluno.id, pedido("lunch"))
        }
        assertEquals(segunda, cardapioService.listarSemana().first())
    }

    @Test
    fun `rota valida os campos e ignora o nome enviado pelo navegador`() {
        val mvc = criarMvc(CardapioRuController(cardapioService))
        val id = cardapioService.listarSemana().first().id
        fun corpo(tipo: String = "lunch", salada: String = "Alface") =
            """{"mealType":"$tipo","mainDish":"P","veganOption":"V","garnish":"G","sideDishes":"A","salad":"$salada","dessert":"S","updatedBy":"Falso"}"""
        fun enviar(usuario: Usuario, conteudo: String) = mvc.perform(
            put("/api/ru/$id/refeicao").with(comoUsuario(usuario.id))
                .contentType(MediaType.APPLICATION_JSON).content(conteudo)
        )

        enviar(moderador, corpo()).andExpect(status().isOk)
            .andExpect(jsonPath("$.lastUpdatedBy").value("Marta"))
        enviar(aluno, corpo()).andExpect(status().isForbidden)
            .andExpect(jsonPath("$.message").value("Apenas moderadores podem alterar o cardápio."))
        enviar(moderador, corpo(salada = " ")).andExpect(status().isBadRequest)
            .andExpect(jsonPath("$.message").value("Preencha o campo salada."))
        enviar(moderador, corpo(tipo = "ceia")).andExpect(status().isBadRequest)
    }

    private fun pedido(tipo: String) = AtualizarRefeicaoRequest(
        mealType = tipo,
        mainDish = " Prato ",
        veganOption = "Vegetariano",
        garnish = "Guarnição",
        sideDishes = "Arroz e feijão",
        salad = "Alface",
        dessert = "Fruta"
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
