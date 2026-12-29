package br.uerj.connect.service

import br.uerj.connect.dto.CadastroUsuarioRequest
import br.uerj.connect.dto.ConfirmarCadastroRequest
import br.uerj.connect.dto.LoginRequest
import br.uerj.connect.dto.SessaoResponse
import br.uerj.connect.dto.toResponse
import br.uerj.connect.exception.ConflitoException
import br.uerj.connect.exception.CredenciaisInvalidasException
import br.uerj.connect.exception.LimiteExcedidoException
import br.uerj.connect.model.Papel
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.UsuarioRepository
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

@Service
class AutenticacaoService(
    private val usuarioRepository: UsuarioRepository,
    private val passwordEncoder: PasswordEncoder,
    private val sendGridEmailService: SendGridEmailService,
    private val tokenService: TokenService,
    private val relogio: Clock
) {
    // Durante a espera fica guardado só o hash da senha, nunca a senha digitada
    private class CadastroPendente(
        val nome: String,
        val matricula: String,
        val curso: String,
        val senhaHash: String,
        val codigo: String,
        val expiraEm: Instant
    ) {
        val tentativas = AtomicInteger()
    }

    private val cadastrosPendentes = ConcurrentHashMap<String, CadastroPendente>()
    private val enviosRecentes = ConcurrentHashMap<String, List<Instant>>()
    private val secureRandom = SecureRandom()

    // Conferido quando o e-mail não existe, para que o tempo de resposta não revele quem tem cadastro
    private val hashFicticio by lazy { gerarHash(UUID.randomUUID().toString()) }

    fun solicitarCodigoCadastro(request: CadastroUsuarioRequest) {
        val email = request.email.trim().lowercase()
        val matricula = request.matricula.trim()
        exigirDadosLivres(email, matricula)

        val agora = relogio.instant()
        descartarExpirados(agora)
        registrarEnvio(email, agora)

        val pendente: CadastroPendente
        try {
            pendente = CadastroPendente(
                nome = request.nome.trim(),
                matricula = matricula,
                curso = request.curso.trim(),
                senhaHash = gerarHash(request.senha),
                codigo = String.format("%06d", secureRandom.nextInt(1_000_000)),
                expiraEm = agora.plus(VALIDADE_CODIGO)
            )
            sendGridEmailService.enviarCodigoVerificacao(email, pendente.nome, pendente.codigo)
        } catch (ex: RuntimeException) {
            // O e-mail não saiu, então o pedido não conta no limite de envios
            enviosRecentes.computeIfPresent(email) { _, envios -> (envios - agora).ifEmpty { null } }
            throw ex
        }

        // Um código novo só substitui o anterior depois de enviado
        cadastrosPendentes[email] = pendente
    }

    @Transactional
    fun confirmarCadastro(request: ConfirmarCadastroRequest): SessaoResponse {
        val email = request.email.trim().lowercase()

        val pendente = cadastrosPendentes[email]
            ?: throw IllegalArgumentException("Nenhuma solicitação de cadastro pendente encontrada para este e-mail. Solicite um novo código.")

        if (!relogio.instant().isBefore(pendente.expiraEm)) {
            cadastrosPendentes.remove(email, pendente)
            throw IllegalArgumentException("O código de verificação expirou. Solicite um novo código.")
        }

        conferirCodigo(email, pendente, request.codigo.trim())
        exigirDadosLivres(email, pendente.matricula)

        // O primeiro usuário cadastrado no banco se torna MODERADOR automaticamente; os demais entram como ALUNO
        val papel = if (usuarioRepository.count() == 0L) Papel.MODERADOR else Papel.ALUNO

        val salvo = try {
            usuarioRepository.saveAndFlush(
                Usuario(
                    nome = pendente.nome,
                    email = email,
                    matricula = pendente.matricula,
                    senhaHash = pendente.senhaHash,
                    curso = pendente.curso,
                    role = papel
                )
            )
        } catch (_: DataIntegrityViolationException) {
            // Outro cadastro com os mesmos dados foi confirmado ao mesmo tempo
            throw ConflitoException("O e-mail ou a matrícula já está sendo utilizado.")
        }

        cadastrosPendentes.remove(email, pendente)
        enviosRecentes.remove(email)
        return abrirSessao(salvo)
    }

    fun autenticar(request: LoginRequest): SessaoResponse {
        val usuario = usuarioRepository.findByEmail(request.email.trim().lowercase()).orElse(null)
        val senhaCorreta = passwordEncoder.matches(request.senha, usuario?.senhaHash ?: hashFicticio)

        if (usuario == null || !senhaCorreta) {
            throw CredenciaisInvalidasException("Credenciais inválidas: e-mail ou senha incorretos.")
        }

        return abrirSessao(usuario)
    }

    private fun abrirSessao(usuario: Usuario): SessaoResponse {
        val token = tokenService.gerar(usuario.id)
        return SessaoResponse(token = token.valor, expiraEm = token.expiraEm, usuario = usuario.toResponse())
    }

    private fun exigirDadosLivres(email: String, matricula: String) {
        if (usuarioRepository.existsByEmail(email)) {
            throw ConflitoException("O e-mail já está sendo utilizado.")
        }
        if (usuarioRepository.existsByMatricula(matricula)) {
            throw ConflitoException("A matrícula já está sendo utilizada.")
        }
    }

    private fun conferirCodigo(email: String, pendente: CadastroPendente, informado: String) {
        val tentativa = pendente.tentativas.incrementAndGet()
        val correto = MessageDigest.isEqual(pendente.codigo.toByteArray(), informado.toByteArray())

        if (correto && tentativa <= MAXIMO_TENTATIVAS) return

        if (tentativa >= MAXIMO_TENTATIVAS) {
            cadastrosPendentes.remove(email, pendente)
            throw LimiteExcedidoException("Muitas tentativas incorretas. Solicite um novo código.")
        }
        throw IllegalArgumentException("Código de verificação incorreto.")
    }

    // Reserva um envio para o e-mail; pedidos simultâneos são tratados um de cada vez
    private fun registrarEnvio(email: String, agora: Instant) {
        enviosRecentes.compute(email) { _, anteriores ->
            val envios = anteriores.orEmpty().filter { it.isAfter(agora.minus(JANELA_ENVIOS)) }

            val espera = envios.lastOrNull()?.let { Duration.between(agora, it.plus(INTERVALO_ENVIOS)).toSeconds() } ?: 0
            if (espera > 0) {
                throw LimiteExcedidoException("Aguarde $espera segundos para pedir um novo código.")
            }
            if (envios.size >= MAXIMO_ENVIOS) {
                throw LimiteExcedidoException("Você pediu muitos códigos. Tente novamente em uma hora.")
            }

            envios + agora
        }
    }

    private fun descartarExpirados(agora: Instant) {
        cadastrosPendentes.values.removeIf { !agora.isBefore(it.expiraEm) }
        enviosRecentes.values.removeIf { envios -> envios.none { it.isAfter(agora.minus(JANELA_ENVIOS)) } }
    }

    private fun gerarHash(senha: String): String =
        passwordEncoder.encode(senha) ?: throw IllegalStateException("Erro ao gerar o hash da senha.")

    private companion object {
        const val MAXIMO_TENTATIVAS = 5
        const val MAXIMO_ENVIOS = 5
        val VALIDADE_CODIGO: Duration = Duration.ofMinutes(10)
        val INTERVALO_ENVIOS: Duration = Duration.ofSeconds(60)
        val JANELA_ENVIOS: Duration = Duration.ofHours(1)
    }
}
