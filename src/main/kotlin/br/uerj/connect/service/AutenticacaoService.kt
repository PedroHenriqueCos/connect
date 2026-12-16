package br.uerj.connect.service

import br.uerj.connect.dto.CadastroUsuarioRequest
import br.uerj.connect.dto.ConfirmarCadastroRequest
import br.uerj.connect.dto.LoginRequest
import br.uerj.connect.dto.UsuarioResponse
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.UsuarioRepository
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.security.SecureRandom
import java.time.LocalDateTime
import java.util.concurrent.ConcurrentHashMap

@Service
class AutenticacaoService(
    private val usuarioRepository: UsuarioRepository,
    private val passwordEncoder: PasswordEncoder,
    private val sendGridEmailService: SendGridEmailService
) {
    private data class CadastroPendente(
        val dados: CadastroUsuarioRequest,
        val codigoOtp: String,
        val expiraEm: LocalDateTime
    )

    private val cadastrosPendentes = ConcurrentHashMap<String, CadastroPendente>()
    private val secureRandom = SecureRandom()

    fun solicitarCodigoCadastro(request: CadastroUsuarioRequest) {
        val emailNormalizado = request.email.trim().lowercase()
        val matriculaNormalizada = request.matricula.trim()

        if (usuarioRepository.existsByEmail(emailNormalizado)) {
            throw IllegalArgumentException("O e-mail já está sendo utilizado.")
        }

        if (usuarioRepository.existsByMatricula(matriculaNormalizada)) {
            throw IllegalArgumentException("A matrícula já está sendo utilizada.")
        }

        val codigo = String.format("%06d", secureRandom.nextInt(1_000_000))
        val pendente = CadastroPendente(
            dados = request.copy(
                nome = request.nome.trim(),
                email = emailNormalizado,
                matricula = matriculaNormalizada,
                curso = request.curso.trim()
            ),
            codigoOtp = codigo,
            expiraEm = LocalDateTime.now().plusMinutes(10)
        )

        cadastrosPendentes[emailNormalizado] = pendente
        sendGridEmailService.enviarCodigoVerificacao(emailNormalizado, pendente.dados.nome, codigo)
    }

    @Transactional
    fun confirmarCadastro(request: ConfirmarCadastroRequest): UsuarioResponse {
        val emailNormalizado = request.email.trim().lowercase()
        val codigoInformado = request.codigo.trim()

        val pendente = cadastrosPendentes[emailNormalizado]
            ?: throw IllegalArgumentException("Nenhuma solicitação de cadastro pendente encontrada para este e-mail. Solicite um novo código.")

        if (LocalDateTime.now().isAfter(pendente.expiraEm)) {
            cadastrosPendentes.remove(emailNormalizado)
            throw IllegalArgumentException("O código de verificação expirou. Solicite um novo código.")
        }

        if (pendente.codigoOtp != codigoInformado) {
            throw IllegalArgumentException("Código de verificação incorreto.")
        }

        if (usuarioRepository.existsByEmail(emailNormalizado)) {
            cadastrosPendentes.remove(emailNormalizado)
            throw IllegalArgumentException("O e-mail já está sendo utilizado.")
        }

        if (usuarioRepository.existsByMatricula(pendente.dados.matricula)) {
            cadastrosPendentes.remove(emailNormalizado)
            throw IllegalArgumentException("A matrícula já está sendo utilizada.")
        }

        val roleAtribuida = if (usuarioRepository.count() == 0L) "MODERADOR" else "ALUNO"

        val hashGerado = passwordEncoder.encode(pendente.dados.senha)
            ?: throw IllegalStateException("Erro ao gerar o hash da senha.")

        val novoUsuario = Usuario(
            nome = pendente.dados.nome,
            email = emailNormalizado,
            matricula = pendente.dados.matricula,
            senhaHash = hashGerado,
            curso = pendente.dados.curso,
            role = roleAtribuida
        )

        val salvo = usuarioRepository.save(novoUsuario)
        cadastrosPendentes.remove(emailNormalizado)
        return toResponse(salvo)
    }

    @Transactional
    fun cadastrar(request: CadastroUsuarioRequest): UsuarioResponse {
        val emailNormalizado = request.email.trim().lowercase()
        val matriculaNormalizada = request.matricula.trim()

        if (usuarioRepository.existsByEmail(emailNormalizado)) {
            throw IllegalArgumentException("O e-mail já está sendo utilizado.")
        }

        if (usuarioRepository.existsByMatricula(matriculaNormalizada)) {
            throw IllegalArgumentException("A matrícula já está sendo utilizada.")
        }

        val roleAtribuida = if (usuarioRepository.count() == 0L) "MODERADOR" else "ALUNO"

        val hashGerado = passwordEncoder.encode(request.senha)
            ?: throw IllegalStateException("Erro ao gerar o hash da senha.")

        val novoUsuario = Usuario(
            nome = request.nome.trim(),
            email = emailNormalizado,
            matricula = matriculaNormalizada,
            senhaHash = hashGerado,
            curso = request.curso.trim(),
            role = roleAtribuida
        )

        val salvo = usuarioRepository.save(novoUsuario)
        return toResponse(salvo)
    }

    fun autenticar(request: LoginRequest): UsuarioResponse {
        val emailNormalizado = request.email.trim().lowercase()

        val usuario = usuarioRepository.findByEmail(emailNormalizado)
            .orElseThrow { IllegalArgumentException("Credenciais inválidas: e-mail ou senha incorretos.") }

        if (!passwordEncoder.matches(request.senha, usuario.senhaHash)) {
            throw IllegalArgumentException("Credenciais inválidas: e-mail ou senha incorretos.")
        }

        return toResponse(usuario)
    }

    private fun toResponse(usuario: Usuario) = UsuarioResponse(
        id = usuario.id,
        nome = usuario.nome,
        email = usuario.email,
        matricula = usuario.matricula,
        curso = usuario.curso,
        campus = usuario.campus,
        bio = usuario.bio,
        fotoUrl = usuario.fotoUrl,
        bannerUrl = usuario.bannerUrl,
        role = usuario.role
    )
}