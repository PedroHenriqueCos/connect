package br.uerj.connect.service

import br.uerj.connect.dto.CategoriaRequest
import br.uerj.connect.dto.CategoriaResponse
import br.uerj.connect.exception.AcessoNegadoException
import br.uerj.connect.exception.ConflitoException
import br.uerj.connect.model.Categoria
import br.uerj.connect.repository.CategoriaRepository
import br.uerj.connect.repository.TopicoRepository
import br.uerj.connect.repository.UsuarioRepository
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class CategoriaService(
    private val categoriaRepository: CategoriaRepository,
    private val topicoRepository: TopicoRepository,
    private val usuarioRepository: UsuarioRepository
) {

    fun listarTodas(): List<CategoriaResponse> {
        return categoriaRepository.findAllByOrderByIdAsc().map { toResponse(it) }
    }

    @Transactional
    fun criar(solicitanteId: Long, request: CategoriaRequest): CategoriaResponse {
        validarModerador(solicitanteId)
        return salvar(Categoria(nome = "", descricao = ""), request)
    }

    @Transactional
    fun atualizar(id: Long, solicitanteId: Long, request: CategoriaRequest): CategoriaResponse {
        validarModerador(solicitanteId)
        return salvar(buscarCategoria(id), request)
    }

    @Transactional
    fun excluir(id: Long, solicitanteId: Long) {
        validarModerador(solicitanteId)
        val categoria = buscarCategoria(id)

        if (topicoRepository.existsByCategoriaId(id)) {
            throw categoriaEmUso(categoria)
        }

        // Todo tópico precisa de uma categoria, então deve restar ao menos uma
        if (categoriaRepository.count() <= 1) {
            throw ConflitoException("Não é possível excluir a única categoria do fórum.")
        }

        try {
            categoriaRepository.delete(categoria)
            categoriaRepository.flush()
        } catch (_: DataIntegrityViolationException) {
            // Um tópico foi publicado na categoria durante a exclusão
            throw categoriaEmUso(categoria)
        }
    }

    private fun salvar(categoria: Categoria, request: CategoriaRequest): CategoriaResponse {
        val nome = request.nome.trim()

        val existente = categoriaRepository.findFirstByNomeIgnoreCase(nome)
        if (existente != null && existente.id != categoria.id) {
            throw nomeRepetido(nome)
        }

        return try {
            val salva = categoriaRepository.saveAndFlush(
                categoria.copy(nome = nome, descricao = request.descricao.trim(), cor = request.cor.uppercase())
            )
            toResponse(salva)
        } catch (_: DataIntegrityViolationException) {
            // Outro moderador cadastrou o mesmo nome ao mesmo tempo
            throw nomeRepetido(nome)
        }
    }

    private fun nomeRepetido(nome: String) = ConflitoException("Já existe uma categoria com o nome \"$nome\".")

    private fun categoriaEmUso(categoria: Categoria) =
        ConflitoException("A categoria \"${categoria.nome}\" tem tópicos publicados e não pode ser excluída.")

    private fun buscarCategoria(id: Long): Categoria =
        categoriaRepository.findById(id).orElseThrow { IllegalArgumentException("Categoria não encontrada.") }

    private fun validarModerador(solicitanteId: Long) {
        val solicitante = usuarioRepository.findById(solicitanteId).orElseThrow {
            IllegalArgumentException("Usuário solicitante não encontrado.")
        }

        if (solicitante.role != "MODERADOR" && solicitante.role != "ADMIN") {
            throw AcessoNegadoException("Apenas moderadores podem gerenciar categorias.")
        }
    }

    private fun toResponse(categoria: Categoria) = CategoriaResponse(
        id = categoria.id,
        nome = categoria.nome,
        descricao = categoria.descricao,
        cor = categoria.cor ?: Categoria.COR_PADRAO
    )
}
