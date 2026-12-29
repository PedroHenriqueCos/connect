package br.uerj.connect.service

import br.uerj.connect.dto.AtualizarTopicoRequest
import br.uerj.connect.dto.CriarTopicoRequest
import br.uerj.connect.dto.TopicoResponse
import br.uerj.connect.exception.AcessoNegadoException
import br.uerj.connect.exception.NaoEncontradoException
import br.uerj.connect.model.Categoria
import br.uerj.connect.model.Topico
import br.uerj.connect.model.TopicoCurtida
import br.uerj.connect.model.TopicoSalvo
import br.uerj.connect.repository.CategoriaRepository
import br.uerj.connect.repository.ComentarioRepository
import br.uerj.connect.repository.TopicoCurtidaRepository
import br.uerj.connect.repository.TopicoRepository
import br.uerj.connect.repository.TopicoSalvoRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class TopicoService(
    private val topicoRepository: TopicoRepository,
    private val permissaoService: PermissaoService,
    private val categoriaRepository: CategoriaRepository,
    private val comentarioRepository: ComentarioRepository,
    private val curtidaRepository: TopicoCurtidaRepository,
    private val salvoRepository: TopicoSalvoRepository
) {

    @Transactional(readOnly = true)
    fun listarTodos(usuarioId: Long): List<TopicoResponse> {
        val curtidos = curtidaRepository.buscarIdsDosTopicos(usuarioId)
        val salvos = salvoRepository.buscarIdsDosTopicos(usuarioId)
        val comentarios = contarComentarios()

        return topicoRepository.findAllByOrderByDataCriacaoDesc().map {
            toResponse(
                it,
                curtido = it.id in curtidos,
                salvo = it.id in salvos,
                totalComentarios = comentarios[it.id] ?: 0
            )
        }
    }

    // Tópicos salvos pelo usuário, do salvamento mais recente ao mais antigo
    @Transactional(readOnly = true)
    fun listarSalvos(usuarioId: Long): List<TopicoResponse> {
        val curtidos = curtidaRepository.buscarIdsDosTopicos(usuarioId)
        val comentarios = contarComentarios()

        return salvoRepository.findByUsuarioIdOrderByDataSalvamentoDesc(usuarioId).map {
            toResponse(
                it.topico,
                curtido = it.topico.id in curtidos,
                salvo = true,
                totalComentarios = comentarios[it.topico.id] ?: 0
            )
        }
    }

    fun criar(autorId: Long, request: CriarTopicoRequest): TopicoResponse {
        val autor = permissaoService.buscarUsuario(autorId)
        val categoria = buscarCategoria(request.categoriaId)

        val novoTopico = Topico(
            titulo = request.titulo,
            conteudo = request.conteudo,
            autor = autor,
            categoria = categoria,
            link = normalizarLink(request.link)
        )

        val salvo = topicoRepository.save(novoTopico)
        return toResponse(salvo)
    }

    // Só o autor edita; o moderador pode excluir, mas não editar
    @Transactional
    fun atualizar(id: Long, solicitanteId: Long, request: AtualizarTopicoRequest): TopicoResponse {
        val topico = buscarTopicoComBloqueio(id)

        if (topico.autor.id != solicitanteId) {
            throw AcessoNegadoException("Apenas o autor pode editar este tópico.")
        }

        topico.titulo = request.titulo
        topico.conteudo = request.conteudo
        topico.categoria = buscarCategoria(request.categoriaId)
        topico.link = normalizarLink(request.link)
        topicoRepository.save(topico)

        return toResponseParaUsuario(topico, solicitanteId)
    }

    // Curte o tópico ou, se o usuário já curtiu, remove a curtida
    @Transactional
    fun alternarCurtida(id: Long, usuarioId: Long): TopicoResponse {
        val topico = buscarTopicoComBloqueio(id)
        val usuario = permissaoService.buscarUsuario(usuarioId)

        val existente = curtidaRepository.findByUsuarioIdAndTopicoId(usuarioId, id)
        if (existente != null) {
            curtidaRepository.delete(existente)
        } else {
            curtidaRepository.save(TopicoCurtida(usuario = usuario, topico = topico))
        }

        // O total é sempre recalculado a partir das curtidas registradas
        topico.votos = curtidaRepository.countByTopicoId(id).toInt()
        topicoRepository.save(topico)

        return toResponseParaUsuario(topico, usuarioId)
    }

    // Salva o tópico ou, se o usuário já salvou, remove dos salvos
    @Transactional
    fun alternarSalvamento(id: Long, usuarioId: Long): TopicoResponse {
        val topico = buscarTopicoComBloqueio(id)
        val usuario = permissaoService.buscarUsuario(usuarioId)

        val existente = salvoRepository.findByUsuarioIdAndTopicoId(usuarioId, id)
        if (existente != null) {
            salvoRepository.delete(existente)
        } else {
            salvoRepository.save(TopicoSalvo(usuario = usuario, topico = topico))
        }

        return toResponseParaUsuario(topico, usuarioId)
    }

    private fun buscarTopicoComBloqueio(id: Long): Topico =
        topicoRepository.buscarPorIdComBloqueio(id) ?: throw NaoEncontradoException("Tópico não encontrado.")

    private fun buscarCategoria(id: Long) =
        categoriaRepository.findById(id).orElseThrow { IllegalArgumentException("Categoria não encontrada.") }

    private fun contarComentarios(): Map<Long, Long> =
        comentarioRepository.contarPorTopico().associate { it.topicoId to it.total }

    // Link em branco equivale a "sem link"
    private fun normalizarLink(link: String?): String? {
        return link?.takeIf { it.isNotBlank() }?.let { ValidadorDeLink.validar(it) }
    }

    @Transactional
    fun deletarTopico(id: Long, solicitanteId: Long) {
        val topico = buscarTopicoComBloqueio(id)

        permissaoService.exigirAutorOuModerador(
            solicitanteId,
            topico.autor.id,
            "Apenas o autor da postagem ou um moderador podem excluir este tópico."
        )

        // Remove primeiro os comentários, as curtidas e os salvamentos vinculados ao tópico para evitar violação de chave estrangeira
        comentarioRepository.deleteAllByTopicoId(id)
        curtidaRepository.deleteAllByTopicoId(id)
        salvoRepository.deleteAllByTopicoId(id)

        topicoRepository.delete(topico)
    }

    // Monta a resposta de um único tópico com a situação atual do usuário
    private fun toResponseParaUsuario(topico: Topico, usuarioId: Long) = toResponse(
        topico,
        curtido = curtidaRepository.findByUsuarioIdAndTopicoId(usuarioId, topico.id) != null,
        salvo = salvoRepository.findByUsuarioIdAndTopicoId(usuarioId, topico.id) != null,
        totalComentarios = comentarioRepository.countByTopicoId(topico.id)
    )

    private fun toResponse(
        topico: Topico,
        curtido: Boolean = false,
        salvo: Boolean = false,
        totalComentarios: Long = 0
    ) = TopicoResponse(
        id = topico.id,
        titulo = topico.titulo,
        conteudo = topico.conteudo,
        dataCriacao = topico.dataCriacao,
        votos = topico.votos,
        nomeAutor = topico.autor.nome,
        nomeCategoria = topico.categoria.nome,
        categoriaId = topico.categoria.id,
        corCategoria = topico.categoria.cor ?: Categoria.COR_PADRAO,
        autorId = topico.autor.id,
        cursoAutor = topico.autor.curso,
        link = topico.link,
        totalComentarios = totalComentarios,
        curtido = curtido,
        salvo = salvo
    )
}