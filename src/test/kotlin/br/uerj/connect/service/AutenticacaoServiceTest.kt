package br.uerj.connect.service

import br.uerj.connect.dto.CadastroUsuarioRequest
import br.uerj.connect.dto.ConfirmarCadastroRequest
import br.uerj.connect.dto.LoginRequest
import br.uerj.connect.exception.ConflitoException
import br.uerj.connect.exception.CredenciaisInvalidasException
import br.uerj.connect.exception.EmailIndisponivelException
import br.uerj.connect.exception.LimiteExcedidoException
import br.uerj.connect.config.TokenConfig
import br.uerj.connect.model.Papel
import br.uerj.connect.repository.UsuarioRepository
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import tools.jackson.databind.json.JsonMapper
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneOffset
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

// Usa um banco H2 em memória, um relógio controlado e um serviço de e-mail simulado.
@DataJpaTest(
    properties = [
        "spring.sql.init.mode=never",
        "spring.jpa.hibernate.ddl-auto=create-drop"
    ]
)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class AutenticacaoServiceTest @Autowired constructor(
    private val usuarioRepository: UsuarioRepository
) {

    private class RelogioDeTeste(var agora: Instant) : Clock() {
        override fun instant() = agora
        override fun getZone() = ZoneOffset.UTC
        override fun withZone(zona: java.time.ZoneId?) = this
        fun avancar(tempo: Duration) {
            agora = agora.plus(tempo)
        }
    }

    private class EmailDeTeste : SendGridEmailService(JsonMapper.builder().build(), "x", "x", "http://localhost") {
        val codigos = mutableListOf<String>()
        var falhar = false

        override fun enviarCodigoVerificacao(destinatarioEmail: String, nomeAluno: String, codigoOtp: String) {
            if (falhar) throw EmailIndisponivelException("Fora do ar")
            codigos += codigoOtp
        }
    }

    private val relogio = RelogioDeTeste(Instant.parse("2026-01-10T12:00:00Z"))
    private val email = EmailDeTeste()
    private val encoder = Argon2PasswordEncoder(16, 32, 1, 1024, 1)
    private lateinit var service: AutenticacaoService

    @BeforeEach
    fun preparar() {
        val tokens = TokenService(TokenConfig("chave-usada-somente-nos-testes-0123456789").jwtEncoder(), relogio, 60)
        service = AutenticacaoService(usuarioRepository, encoder, email, tokens, relogio)
    }

    @AfterEach
    fun limpar() = usuarioRepository.deleteAll()

    @Test
    fun `primeiro cadastro vira moderador e os demais alunos`() {
        val ana = cadastrar("ana@uerj.br", "001")
        assertEquals(Papel.MODERADOR, ana.usuario.role)
        assertEquals(relogio.agora.plus(Duration.ofMinutes(60)), ana.expiraEm)
        assertEquals(Papel.ALUNO, cadastrar("bia@uerj.br", "002").usuario.role)
    }

    @Test
    fun `senha e guardada como hash argon2id e permite entrar`() {
        cadastrar("Ana@UERJ.br", "001")

        val hash = usuarioRepository.findByEmail("ana@uerj.br").get().senhaHash
        assertTrue(hash.startsWith("\$argon2id\$"))
        assertFalse("segredo" in hash)

        assertEquals("ana@uerj.br", service.autenticar(LoginRequest(" ana@uerj.br ", "segredo")).usuario.email)
        assertThrows<CredenciaisInvalidasException> { service.autenticar(LoginRequest("ana@uerj.br", "errada")) }
        assertThrows<CredenciaisInvalidasException> { service.autenticar(LoginRequest("outra@uerj.br", "segredo")) }
    }

    @Test
    fun `cadastro pendente nao guarda a senha digitada`() {
        service.solicitarCodigoCadastro(pedido("ana@uerj.br", "001"))

        val campo = AutenticacaoService::class.java.getDeclaredField("cadastrosPendentes").apply { isAccessible = true }
        val pendente = (campo.get(service) as Map<*, *>).values.single()!!
        val valores = pendente.javaClass.declaredFields.map { it.isAccessible = true; it.get(pendente).toString() }
        assertTrue(valores.any { it.startsWith("\$argon2id\$") })
        assertFalse(valores.any { it == "segredo" })
    }

    @Test
    fun `cinco codigos errados cancelam o cadastro`() {
        service.solicitarCodigoCadastro(pedido("ana@uerj.br", "001"))
        val errado = if (email.codigos.last() == "000000") "111111" else "000000"

        repeat(4) { assertThrows<IllegalArgumentException> { confirmar("ana@uerj.br", errado) } }
        assertThrows<LimiteExcedidoException> { confirmar("ana@uerj.br", errado) }

        // Nem o código certo vale depois do bloqueio
        assertThrows<IllegalArgumentException> { confirmar("ana@uerj.br", email.codigos.last()) }
        assertEquals(0, usuarioRepository.count())
    }

    @Test
    fun `codigo certo vale na quinta tentativa mas nao depois de dez minutos`() {
        service.solicitarCodigoCadastro(pedido("ana@uerj.br", "001"))
        val errado = if (email.codigos.last() == "000000") "111111" else "000000"
        repeat(4) { assertThrows<IllegalArgumentException> { confirmar("ana@uerj.br", errado) } }
        confirmar("ana@uerj.br", email.codigos.last())

        service.solicitarCodigoCadastro(pedido("bia@uerj.br", "002"))
        relogio.avancar(Duration.ofMinutes(10))
        assertThrows<IllegalArgumentException> { confirmar("bia@uerj.br", email.codigos.last()) }
    }

    @Test
    fun `reenvio exige um minuto de espera e no maximo cinco por hora`() {
        val pedido = pedido("ana@uerj.br", "001")
        service.solicitarCodigoCadastro(pedido)
        val espera = assertThrows<LimiteExcedidoException> { service.solicitarCodigoCadastro(pedido) }
        assertEquals("Aguarde 60 segundos para pedir um novo código.", espera.message)

        repeat(4) {
            relogio.avancar(Duration.ofSeconds(60))
            service.solicitarCodigoCadastro(pedido)
        }
        relogio.avancar(Duration.ofSeconds(60))
        assertThrows<LimiteExcedidoException> { service.solicitarCodigoCadastro(pedido) }
        assertEquals(5, email.codigos.size)

        // O limite é por e-mail e termina depois de uma hora
        service.solicitarCodigoCadastro(pedido("bia@uerj.br", "002"))
        relogio.avancar(Duration.ofHours(1))
        service.solicitarCodigoCadastro(pedido)
    }

    @Test
    fun `falha no envio nao conta no limite nem invalida o codigo anterior`() {
        val pedido = pedido("ana@uerj.br", "001")
        service.solicitarCodigoCadastro(pedido)
        relogio.avancar(Duration.ofSeconds(60))

        email.falhar = true
        assertThrows<EmailIndisponivelException> { service.solicitarCodigoCadastro(pedido) }
        confirmar("ana@uerj.br", email.codigos.single())

        assertThrows<EmailIndisponivelException> { service.solicitarCodigoCadastro(pedido("bia@uerj.br", "002")) }
        email.falhar = false
        service.solicitarCodigoCadastro(pedido("bia@uerj.br", "002"))
    }

    @Test
    fun `email e matricula ja usados geram conflito`() {
        cadastrar("ana@uerj.br", "001")
        assertThrows<ConflitoException> { service.solicitarCodigoCadastro(pedido("ANA@uerj.br", "009")) }
        assertThrows<ConflitoException> { service.solicitarCodigoCadastro(pedido("bia@uerj.br", "001")) }

        // A matrícula foi usada por outra pessoa enquanto o código estava pendente
        service.solicitarCodigoCadastro(pedido("caio@uerj.br", "003"))
        val codigoCaio = email.codigos.last()
        cadastrar("davi@uerj.br", "003")
        assertThrows<ConflitoException> { confirmar("caio@uerj.br", codigoCaio) }
    }

    private fun pedido(email: String, matricula: String) =
        CadastroUsuarioRequest("Nome", email, matricula, "segredo", "Computação")

    private fun confirmar(email: String, codigo: String) =
        service.confirmarCadastro(ConfirmarCadastroRequest(email, codigo))

    private fun cadastrar(endereco: String, matricula: String) = service.run {
        solicitarCodigoCadastro(pedido(endereco, matricula))
        confirmar(endereco, email.codigos.last())
    }
}
