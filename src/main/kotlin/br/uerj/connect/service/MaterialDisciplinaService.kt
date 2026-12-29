package br.uerj.connect.service

import br.uerj.connect.dto.CriarMaterialRequest
import br.uerj.connect.dto.MaterialResponse
import br.uerj.connect.dto.toResponse
import br.uerj.connect.exception.NaoEncontradoException
import br.uerj.connect.model.MaterialDisciplina
import br.uerj.connect.model.TipoMaterial
import br.uerj.connect.repository.MaterialDisciplinaRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class MaterialDisciplinaService(
    private val materialRepository: MaterialDisciplinaRepository,
    private val permissaoService: PermissaoService
) {

    @Transactional(readOnly = true)
    fun listarPorDisciplina(codigoDisciplina: String): List<MaterialResponse> {
        return materialRepository.findByCodigoDisciplinaOrderByDataCriacaoDesc(codigoDisciplina)
            .map { it.toResponse() }
    }

    @Transactional
    fun criarMaterial(autorId: Long, req: CriarMaterialRequest): MaterialResponse {
        val url = req.url?.takeIf { it.isNotBlank() }?.let { ValidadorDeLink.validar(it) }

        val novoMaterial = MaterialDisciplina(
            titulo = req.titulo.trim(),
            url = url.orEmpty(),
            descricao = req.descricao?.trim(),
            codigoDisciplina = req.codigoDisciplina,
            tipo = if (url == null) TipoMaterial.LINK else req.tipo,
            autor = permissaoService.buscarUsuario(autorId)
        )

        return materialRepository.save(novoMaterial).toResponse()
    }

    @Transactional
    fun excluirMaterial(materialId: Long, solicitanteId: Long) {
        val material = materialRepository.findById(materialId)
            .orElseThrow { NaoEncontradoException("Material não encontrado.") }

        permissaoService.exigirAutorOuModerador(
            solicitanteId,
            material.autor.id,
            "Apenas o autor ou um moderador podem excluir este material."
        )

        materialRepository.delete(material)
    }
}