package br.uerj.connect.service

import br.uerj.connect.dto.AvisoRequest
import br.uerj.connect.dto.AvisoResponse
import br.uerj.connect.exception.NaoEncontradoException
import br.uerj.connect.model.Aviso
import br.uerj.connect.repository.AvisoRepository
import jakarta.annotation.PostConstruct
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDateTime

@Service
class AvisoService(
    private val avisoRepository: AvisoRepository,
    private val permissaoService: PermissaoService
) {

    @PostConstruct
    fun inicializarAvisosPadrao() {
        if (avisoRepository.count() == 0L) {
            val avisosIniciais = listOf(
                Aviso(
                    titulo = "Laboratórios de TI (FCEE)",
                    conteudo = "Acesso liberado para projetos práticos e grupos de estudo.",
                    categoria = "Infraestrutura",
                    autorNome = "Coordenação UERJ-ZO"
                ),
                Aviso(
                    titulo = "Biblioteca Setorial ZO",
                    conteudo = "Novos exemplares de Redes e Engenharia de Software disponíveis.",
                    categoria = "Biblioteca",
                    autorNome = "Coordenação UERJ-ZO"
                )
            )
            avisoRepository.saveAll(avisosIniciais)
        }
    }

    @Transactional(readOnly = true)
    fun listarTodos(): List<AvisoResponse> {
        return avisoRepository.findAllByOrderByDestaqueDescDataCriacaoDescIdDesc().map { toResponse(it) }
    }

    @Transactional
    fun criar(solicitanteId: Long, request: AvisoRequest): AvisoResponse {
        val moderador = validarModerador(solicitanteId)

        val novoAviso = Aviso(
            titulo = request.titulo.trim(),
            conteudo = request.conteudo.trim(),
            categoria = request.categoria.trim().ifEmpty { "Geral" },
            autorNome = moderador.nome,
            autor = moderador,
            destaque = request.destaque
        )

        val salvo = avisoRepository.save(novoAviso)
        return toResponse(salvo)
    }

    @Transactional
    fun atualizar(id: Long, solicitanteId: Long, request: AvisoRequest): AvisoResponse {
        validarModerador(solicitanteId)

        val avisoExistente = avisoRepository.findById(id).orElseThrow {
            NaoEncontradoException("Aviso não encontrado.")
        }

        val avisoAtualizado = avisoExistente.copy(
            titulo = request.titulo.trim(),
            conteudo = request.conteudo.trim(),
            categoria = request.categoria.trim().ifEmpty { "Geral" },
            destaque = request.destaque,
            dataAtualizacao = LocalDateTime.now()
        )

        val salvo = avisoRepository.save(avisoAtualizado)
        return toResponse(salvo)
    }

    @Transactional
    fun deletar(id: Long, solicitanteId: Long) {
        validarModerador(solicitanteId)

        if (!avisoRepository.existsById(id)) {
            throw NaoEncontradoException("Aviso não encontrado.")
        }

        avisoRepository.deleteById(id)
    }

    private fun validarModerador(solicitanteId: Long) =
        permissaoService.exigirModerador(solicitanteId, "Apenas moderadores podem gerenciar avisos.")

    private fun toResponse(aviso: Aviso) = AvisoResponse(
        id = aviso.id,
        titulo = aviso.titulo,
        conteudo = aviso.conteudo,
        categoria = aviso.categoria,
        autorNome = aviso.autor?.nome ?: aviso.autorNome,
        autorId = aviso.autor?.id,
        destaque = aviso.destaque,
        dataCriacao = aviso.dataCriacao,
        dataAtualizacao = aviso.dataAtualizacao
    )
}