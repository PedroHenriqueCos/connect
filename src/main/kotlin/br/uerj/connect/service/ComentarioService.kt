package br.uerj.connect.service

import br.uerj.connect.dto.ComentarioResponse
import br.uerj.connect.dto.CriarComentarioRequest
import br.uerj.connect.exception.NaoEncontradoException
import br.uerj.connect.model.Comentario
import br.uerj.connect.repository.ComentarioRepository
import br.uerj.connect.repository.TopicoRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ComentarioService(
    private val comentarioRepository: ComentarioRepository,
    private val topicoRepository: TopicoRepository,
    private val permissaoService: PermissaoService
) {

    @Transactional(readOnly = true)
    fun listarPorTopico(topicoId: Long): List<ComentarioResponse> {
        return comentarioRepository.findByTopicoIdOrderByDataCriacaoAsc(topicoId).map { it.toResponse() }
    }

    @Transactional
    fun criarComentario(topicoId: Long, autorId: Long, request: CriarComentarioRequest): ComentarioResponse {
        val topico = topicoRepository.findById(topicoId)
            .orElseThrow { NaoEncontradoException("Tópico não encontrado.") }

        val comentario = Comentario(
            conteudo = request.conteudo,
            topico = topico,
            usuario = permissaoService.buscarUsuario(autorId)
        )

        val salvo = comentarioRepository.save(comentario)
        return salvo.toResponse()
    }

    @Transactional
    fun deletarComentario(topicoId: Long, comentarioId: Long, solicitanteId: Long) {
        val comentario = comentarioRepository.findById(comentarioId).orElse(null)
            ?.takeIf { it.topico.id == topicoId }
            ?: throw NaoEncontradoException("Comentário não encontrado.")

        permissaoService.exigirAutorOuModerador(
            solicitanteId,
            comentario.usuario.id,
            "Apenas o autor ou um moderador podem excluir este comentário."
        )
        comentarioRepository.delete(comentario)
    }

    private fun Comentario.toResponse() = ComentarioResponse(
        id = this.id,
        conteudo = this.conteudo,
        dataCriacao = this.dataCriacao,
        topicoId = this.topico.id,
        autorId = this.usuario.id,
        autorNome = this.usuario.nome,
        autorCurso = this.usuario.curso
    )
}
