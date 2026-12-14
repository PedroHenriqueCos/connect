package br.uerj.connect.service

import br.uerj.connect.dto.CadastroUsuarioRequest
import br.uerj.connect.dto.LoginRequest
import br.uerj.connect.dto.UsuarioResponse
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.UsuarioRepository
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class AutenticacaoService(
    private val usuarioRepository: UsuarioRepository,
    private val passwordEncoder: PasswordEncoder
) {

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

        // Primeiro usuário cadastrado se torna MODERADOR; os demais entram como ALUNO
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