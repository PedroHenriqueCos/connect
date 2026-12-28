package br.uerj.connect.controller

import br.uerj.connect.dto.CategoriaRequest
import br.uerj.connect.dto.CategoriaResponse
import br.uerj.connect.service.CategoriaService
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.tags.Tag
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

@Tag(name = "Categorias", description = "Endpoints para consulta e gestão das categorias do fórum")
@RestController
@RequestMapping("/api/categorias")
@CrossOrigin(origins = ["*"])
class CategoriaController(
    private val categoriaService: CategoriaService
) {

    @Operation(summary = "Listar todas as categorias")
    @GetMapping
    fun listarTodas(): ResponseEntity<List<CategoriaResponse>> {
        return ResponseEntity.ok(categoriaService.listarTodas())
    }

    @Operation(summary = "Criar uma categoria (Apenas Moderadores)")
    @PostMapping
    fun criar(
        @RequestParam solicitanteId: Long,
        @Valid @RequestBody request: CategoriaRequest
    ): ResponseEntity<CategoriaResponse> {
        return ResponseEntity.status(HttpStatus.CREATED).body(categoriaService.criar(solicitanteId, request))
    }

    @Operation(summary = "Editar uma categoria (Apenas Moderadores)")
    @PutMapping("/{id}")
    fun atualizar(
        @PathVariable id: Long,
        @RequestParam solicitanteId: Long,
        @Valid @RequestBody request: CategoriaRequest
    ): ResponseEntity<CategoriaResponse> {
        return ResponseEntity.ok(categoriaService.atualizar(id, solicitanteId, request))
    }

    @Operation(summary = "Excluir uma categoria sem tópicos (Apenas Moderadores)")
    @DeleteMapping("/{id}")
    fun excluir(
        @PathVariable id: Long,
        @RequestParam solicitanteId: Long
    ): ResponseEntity<Void> {
        categoriaService.excluir(id, solicitanteId)
        return ResponseEntity.noContent().build()
    }
}
