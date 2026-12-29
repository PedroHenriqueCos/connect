package br.uerj.connect.service

import br.uerj.connect.dto.AtualizarUsuarioRequest
import br.uerj.connect.dto.UsuarioResponse
import br.uerj.connect.dto.toResponse
import br.uerj.connect.exception.AcessoNegadoException
import br.uerj.connect.model.Papel
import br.uerj.connect.repository.UsuarioRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.multipart.MultipartFile

@Service
class UsuarioService(
    private val usuarioRepository: UsuarioRepository,
    private val permissaoService: PermissaoService,
    private val arquivoService: ArquivoService
) {

    fun buscarPorId(id: Long): UsuarioResponse = permissaoService.buscarUsuario(id).toResponse()

    fun listarTodosUsuarios(solicitanteId: Long): List<UsuarioResponse> {
        exigirModerador(solicitanteId)
        return usuarioRepository.findAll()
            .sortedBy { it.nome.lowercase() }
            .map { it.toResponse() }
    }

    @Transactional
    fun atualizarPerfil(id: Long, solicitanteId: Long, request: AtualizarUsuarioRequest): UsuarioResponse {
        exigirProprioPerfil(id, solicitanteId)

        val usuarioAtualizado = permissaoService.buscarUsuario(id).copy(
            nome = request.nome.trim(),
            curso = request.curso.trim(),
            campus = request.campus?.trim()?.takeIf { it.isNotEmpty() },
            bio = request.bio?.trim()?.takeIf { it.isNotEmpty() }
        )

        return usuarioRepository.save(usuarioAtualizado).toResponse()
    }

    @Transactional
    fun atualizarImagens(
        id: Long,
        solicitanteId: Long,
        foto: MultipartFile?,
        banner: MultipartFile?
    ): UsuarioResponse {
        exigirProprioPerfil(id, solicitanteId)
        val usuario = permissaoService.buscarUsuario(id)
        // Guardadas antes de salvar, pois o save atualiza também o objeto já carregado
        val fotoAntiga = usuario.fotoUrl
        val bannerAntigo = usuario.bannerUrl

        // Confere as duas imagens antes de gravar qualquer uma
        listOfNotNull(foto, banner).forEach { arquivoService.validarImagemPerfil(it) }

        val atualizado = usuarioRepository.saveAndFlush(
            usuario.copy(
                fotoUrl = foto?.let { arquivoService.salvarImagemPerfil(it, "avatar_$id") } ?: fotoAntiga,
                bannerUrl = banner?.let { arquivoService.salvarImagemPerfil(it, "banner_$id") } ?: bannerAntigo
            )
        )

        if (foto != null) arquivoService.removerImagemPerfil(fotoAntiga)
        if (banner != null) arquivoService.removerImagemPerfil(bannerAntigo)
        return atualizado.toResponse()
    }

    @Transactional
    fun concederModerador(moderadorId: Long, alvoId: Long): UsuarioResponse {
        exigirModerador(moderadorId)
        return alterarPapel(alvoId, Papel.MODERADOR)
    }

    @Transactional
    fun revogarModerador(moderadorId: Long, alvoId: Long): UsuarioResponse {
        exigirModerador(moderadorId)

        if (moderadorId == alvoId) {
            throw IllegalArgumentException("Você não pode remover sua própria permissão de moderador.")
        }

        return alterarPapel(alvoId, Papel.ALUNO)
    }

    private fun alterarPapel(alvoId: Long, papel: String): UsuarioResponse =
        usuarioRepository.save(permissaoService.buscarUsuario(alvoId).copy(role = papel)).toResponse()

    private fun exigirModerador(usuarioId: Long) =
        permissaoService.exigirModerador(usuarioId, "Apenas moderadores podem gerenciar usuários e papéis.")

    private fun exigirProprioPerfil(id: Long, solicitanteId: Long) {
        if (id != solicitanteId) {
            throw AcessoNegadoException("Você só pode alterar o próprio perfil.")
        }
    }
}
