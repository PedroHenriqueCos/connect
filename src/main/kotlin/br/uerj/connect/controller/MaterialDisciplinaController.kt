package br.uerj.connect.controller

import br.uerj.connect.config.UsuarioLogado
import br.uerj.connect.dto.CriarMaterialRequest
import br.uerj.connect.dto.MaterialResponse
import br.uerj.connect.service.MaterialDisciplinaService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/materiais")
class MaterialDisciplinaController(
    private val materialService: MaterialDisciplinaService
) {

    @GetMapping
    fun listarPorDisciplina(@RequestParam disciplina: String): ResponseEntity<List<MaterialResponse>> {
        return ResponseEntity.ok(materialService.listarPorDisciplina(disciplina))
    }

    @PostMapping
    fun criarMaterial(
        @UsuarioLogado usuarioId: Long,
        @Valid @RequestBody req: CriarMaterialRequest
    ): ResponseEntity<MaterialResponse> {
        return ResponseEntity.status(HttpStatus.CREATED).body(materialService.criarMaterial(usuarioId, req))
    }

    @DeleteMapping("/{id}")
    fun excluirMaterial(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long
    ): ResponseEntity<Void> {
        materialService.excluirMaterial(id, usuarioId)
        return ResponseEntity.noContent().build()
    }
}