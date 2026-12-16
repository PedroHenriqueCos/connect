package br.uerj.connect.service

import br.uerj.connect.dto.AtualizarUsuarioRequest
import br.uerj.connect.dto.CadastroUsuarioRequest
import br.uerj.connect.dto.LoginRequest
import br.uerj.connect.dto.UsuarioResponse
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.UsuarioRepository
import org.springframework.beans.factory.annotation.Value
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.multipart.MultipartFile
import java.nio.file.Files
import java.nio.file.Paths
import java.nio.file.StandardCopyOption
import java.util.UUID

@Service
class UsuarioService(
    private val usuarioRepository: UsuarioRepository,
    private val passwordEncoder: PasswordEncoder,
    @Value("\${app.upload.dir:uploads}")
    private val uploadDir: String
) {

    @Transactional
    fun cadastrar(request: CadastroUsuarioRequest): UsuarioResponse {
        if (usuarioRepository.existsByEmail(request.email)) {
            throw IllegalArgumentException("Já existe um usuário cadastrado com este e-mail.")
        }

        if (usuarioRepository.existsByMatricula(request.matricula)) {
            throw IllegalArgumentException("Já existe um usuário cadastrado com esta matrícula.")
        }

        // O primeiro usuário cadastrado no banco se torna MODERADOR automaticamente; os demais entram como ALUNO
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

    fun buscarPorId(id: Long): UsuarioResponse {
        val usuario = usuarioRepository.findById(id)
            .orElseThrow { IllegalArgumentException("Usuário não encontrado com ID: $id") }
        return toResponse(usuario)
    }

    fun listarTodosUsuarios(solicitanteId: Long): List<UsuarioResponse> {
        validarModerador(solicitanteId)
        return usuarioRepository.findAll()
            .sortedBy { it.nome.lowercase() }
            .map { toResponse(it) }
    }

    @Transactional
    fun atualizarPerfil(id: Long, request: AtualizarUsuarioRequest): UsuarioResponse {
        val usuario = usuarioRepository.findById(id).orElseThrow {
            IllegalArgumentException("Usuário não encontrado com o ID: $id")
        }

        val usuarioAtualizado = usuario.copy(
            nome = request.nome.trim(),
            curso = request.curso.trim(),
            campus = request.campus?.trim()?.takeIf { it.isNotEmpty() },
            bio = request.bio?.trim()?.takeIf { it.isNotEmpty() }
        )

        val salvo = usuarioRepository.save(usuarioAtualizado)
        return toResponse(salvo)
    }

    @Transactional
    fun atualizarImagens(id: Long, foto: MultipartFile?, banner: MultipartFile?): UsuarioResponse {
        val usuario = usuarioRepository.findById(id).orElseThrow {
            IllegalArgumentException("Usuário não encontrado com o ID: $id")
        }

        val novaFotoUrl = if (foto != null && !foto.isEmpty) {
            removerArquivoAntigo(usuario.fotoUrl)
            salvarImagem(foto, "avatar_$id")
        } else {
            usuario.fotoUrl
        }

        val novoBannerUrl = if (banner != null && !banner.isEmpty) {
            removerArquivoAntigo(usuario.bannerUrl)
            salvarImagem(banner, "banner_$id")
        } else {
            usuario.bannerUrl
        }

        val usuarioAtualizado = usuario.copy(
            fotoUrl = novaFotoUrl,
            bannerUrl = novoBannerUrl
        )

        val salvo = usuarioRepository.save(usuarioAtualizado)
        return toResponse(salvo)
    }

    @Transactional
    fun concederModerador(moderadorId: Long, alvoId: Long): UsuarioResponse {
        validarModerador(moderadorId)

        val alvo = usuarioRepository.findById(alvoId).orElseThrow {
            IllegalArgumentException("Usuário alvo não encontrado.")
        }

        val alvoAtualizado = alvo.copy(role = "MODERADOR")
        val salvo = usuarioRepository.save(alvoAtualizado)
        return toResponse(salvo)
    }

    @Transactional
    fun revogarModerador(moderadorId: Long, alvoId: Long): UsuarioResponse {
        validarModerador(moderadorId)

        if (moderadorId == alvoId) {
            throw IllegalArgumentException("Você não pode remover sua própria permissão de moderador.")
        }

        val alvo = usuarioRepository.findById(alvoId).orElseThrow {
            IllegalArgumentException("Usuário alvo não encontrado.")
        }

        val alvoAtualizado = alvo.copy(role = "ALUNO")
        val salvo = usuarioRepository.save(alvoAtualizado)
        return toResponse(salvo)
    }

    private fun validarModerador(solicitanteId: Long): Usuario {
        val solicitante = usuarioRepository.findById(solicitanteId).orElseThrow {
            IllegalArgumentException("Moderador solicitante não encontrado.")
        }

        if (solicitante.role != "MODERADOR" && solicitante.role != "ADMIN") {
            throw IllegalStateException("Apenas moderadores podem gerenciar permissões de usuários.")
        }

        return solicitante
    }

    private fun salvarImagem(arquivo: MultipartFile, prefixo: String): String {
        val diretorioUpload = Paths.get(uploadDir, "perfis").toAbsolutePath().normalize()
        Files.createDirectories(diretorioUpload)

        val extensao = arquivo.originalFilename
            ?.substringAfterLast('.', "")
            ?.takeIf { it.isNotBlank() }
            ?: "jpg"

        val nomeArquivo = "${prefixo}_${UUID.randomUUID()}.$extensao"
        val destino = diretorioUpload.resolve(nomeArquivo)

        arquivo.inputStream.use { input ->
            Files.copy(input, destino, StandardCopyOption.REPLACE_EXISTING)
        }

        return "/uploads/perfis/$nomeArquivo"
    }

    private fun removerArquivoAntigo(urlRelativa: String?) {
        if (urlRelativa.isNullOrBlank() || !urlRelativa.startsWith("/uploads/")) return
        try {
            val subCaminho = urlRelativa.removePrefix("/uploads/")
            val caminho = Paths.get(uploadDir).toAbsolutePath().normalize().resolve(subCaminho)
            Files.deleteIfExists(caminho)
        } catch (_: Exception) {
            // Ignora falha ao remover arquivo antigo para não bloquear a atualização
        }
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