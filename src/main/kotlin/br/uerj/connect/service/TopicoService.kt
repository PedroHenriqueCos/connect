package br.uerj.connect.service

import br.uerj.connect.dto.CriarTopicoRequest
import br.uerj.connect.dto.TopicoResponse
import br.uerj.connect.model.Topico
import br.uerj.connect.model.TopicoCurtida
import br.uerj.connect.model.TopicoSalvo
import br.uerj.connect.repository.CategoriaRepository
import br.uerj.connect.repository.ComentarioRepository
import br.uerj.connect.repository.TopicoCurtidaRepository
import br.uerj.connect.repository.TopicoRepository
import br.uerj.connect.repository.TopicoSalvoRepository
import br.uerj.connect.repository.UsuarioRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class TopicoService(
    private val topicoRepository: TopicoRepository,
    private val usuarioRepository: UsuarioRepository,
    private val categoriaRepository: CategoriaRepository,
    private val comentarioRepository: ComentarioRepository,
    private val curtidaRepository: TopicoCurtidaRepository,
    private val salvoRepository: TopicoSalvoRepository
) {

    @Transactional(readOnly = true)
    fun listarTodos(usuarioId: Long? = null): List<TopicoResponse> {
        val curtidos = usuarioId?.let { curtidaRepository.buscarIdsDosTopicos(it) } ?: emptySet()
        val salvos = usuarioId?.let { salvoRepository.buscarIdsDosTopicos(it) } ?: emptySet()

        return topicoRepository.findAllByOrderByDataCriacaoDesc().map {
            toResponse(it, curtido = it.id in curtidos, salvo = it.id in salvos)
        }
    }

    // Tópicos salvos pelo usuário, do salvamento mais recente ao mais antigo
    @Transactional(readOnly = true)
    fun listarSalvos(usuarioId: Long): List<TopicoResponse> {
        val curtidos = curtidaRepository.buscarIdsDosTopicos(usuarioId)

        return salvoRepository.findByUsuarioIdOrderByDataSalvamentoDesc(usuarioId).map {
            toResponse(it.topico, curtido = it.topico.id in curtidos, salvo = true)
        }
    }

    fun criar(request: CriarTopicoRequest): TopicoResponse {
        val autor = usuarioRepository.findById(request.usuarioId)
            .orElseThrow { IllegalArgumentException("Usuário não encontrado.") }

        val categoria = categoriaRepository.findById(request.categoriaId)
            .orElseThrow { IllegalArgumentException("Categoria não encontrada.") }

        val novoTopico = Topico(
            titulo = request.titulo,
            conteudo = request.conteudo,
            autor = autor,
            categoria = categoria
        )

        val salvo = topicoRepository.save(novoTopico)
        return toResponse(salvo)
    }

    // Curte o tópico ou, se o usuário já curtiu, remove a curtida
    @Transactional
    fun alternarCurtida(id: Long, usuarioId: Long): TopicoResponse {
        val topico = buscarTopicoComBloqueio(id)
        val usuario = buscarUsuario(usuarioId)

        val existente = curtidaRepository.findByUsuarioIdAndTopicoId(usuarioId, id)
        if (existente != null) {
            curtidaRepository.delete(existente)
        } else {
            curtidaRepository.save(TopicoCurtida(usuario = usuario, topico = topico))
        }

        // O total é sempre recalculado a partir das curtidas registradas
        topico.votos = curtidaRepository.countByTopicoId(id).toInt()
        topicoRepository.save(topico)

        val salvo = salvoRepository.findByUsuarioIdAndTopicoId(usuarioId, id) != null
        return toResponse(topico, curtido = existente == null, salvo = salvo)
    }

    // Salva o tópico ou, se o usuário já salvou, remove dos salvos
    @Transactional
    fun alternarSalvamento(id: Long, usuarioId: Long): TopicoResponse {
        val topico = buscarTopicoComBloqueio(id)
        val usuario = buscarUsuario(usuarioId)

        val existente = salvoRepository.findByUsuarioIdAndTopicoId(usuarioId, id)
        if (existente != null) {
            salvoRepository.delete(existente)
        } else {
            salvoRepository.save(TopicoSalvo(usuario = usuario, topico = topico))
        }

        val curtido = curtidaRepository.findByUsuarioIdAndTopicoId(usuarioId, id) != null
        return toResponse(topico, curtido = curtido, salvo = existente == null)
    }

    private fun buscarTopicoComBloqueio(id: Long): Topico =
        topicoRepository.buscarPorIdComBloqueio(id) ?: throw IllegalArgumentException("Tópico não encontrado.")

    private fun buscarUsuario(id: Long) =
        usuarioRepository.findById(id).orElseThrow { IllegalArgumentException("Usuário não encontrado.") }

    @Transactional
    fun deletarTopico(id: Long, solicitanteId: Long) {
        val topico = buscarTopicoComBloqueio(id)

        val solicitante = usuarioRepository.findById(solicitanteId).orElseThrow {
            IllegalArgumentException("Usuário solicitante não encontrado com ID: $solicitanteId")
        }

        // Verifica se o solicitante é o autor do post OU se é Moderador/Admin
        val isAutor = topico.autor.id == solicitante.id
        val isModerador = solicitante.role == "MODERADOR" || solicitante.role == "ADMIN"

        if (!isAutor && !isModerador) {
            throw IllegalStateException("Apenas o autor da postagem ou um moderador podem excluir este tópico.")
        }

        // Remove primeiro os comentários, as curtidas e os salvamentos vinculados ao tópico para evitar violação de chave estrangeira
        comentarioRepository.deleteAllByTopicoId(id)
        curtidaRepository.deleteAllByTopicoId(id)
        salvoRepository.deleteAllByTopicoId(id)

        topicoRepository.delete(topico)
    }

    private fun toResponse(
        topico: Topico,
        curtido: Boolean = false,
        salvo: Boolean = false
    ) = TopicoResponse(
        id = topico.id,
        titulo = topico.titulo,
        conteudo = topico.conteudo,
        dataCriacao = topico.dataCriacao,
        votos = topico.votos,
        nomeAutor = topico.autor.nome,
        nomeCategoria = topico.categoria.nome,
        autorId = topico.autor.id,
        curtido = curtido,
        salvo = salvo
    )
}