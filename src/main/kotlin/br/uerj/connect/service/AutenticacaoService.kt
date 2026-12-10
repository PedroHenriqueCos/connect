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
        if (usuarioRepository.existsByEmail(request.email)) {
            throw IllegalArgumentException("Já existe um usuário cadastrado com este e-mail.")
        }

        if (usuarioRepository.existsByMatricula(request.matricula)) {
            throw IllegalArgumentException("Já existe um usuário cadastrado com esta matrícula.")
        }

        // Primeiro usuário cadastrado se torna MODERADOR; os demais entram como ALUNO
        val roleAtribuida = if (usuarioRepository.count() == 0L) "MODERADOR" else "ALUNO"

        val hashGerado = passwordEncoder.encode(request.senha)
            ?: throw IllegalStateException("Erro ao gerar o hash da senha.")

        val novoUsuario = Usuario(
            nome = request.nome,
            email = request.email,
            matricula = request.matricula,
            senhaHash = hashGerado,
            curso = request.curso,
            role = roleAtribuida
        )

        val salvo = usuarioRepository.save(novoUsuario)
        return toResponse(salvo)
    }

    fun autenticar(request: LoginRequest): UsuarioResponse {
        val usuario = usuarioRepository.findByEmail(request.email)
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