package br.uerj.connect.controller

import br.uerj.connect.config.UsuarioLogado
import br.uerj.connect.dto.AvisoRequest
import br.uerj.connect.dto.AvisoResponse
import br.uerj.connect.service.AvisoService
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.tags.Tag
import jakarta.validation.Valid
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

@Tag(name = "Avisos", description = "Endpoints para consulta e gestão de avisos acadêmicos")
@RestController
@RequestMapping("/api/avisos")
class AvisoController(
    private val avisoService: AvisoService
) {

    @Operation(summary = "Listar todos os avisos: destacados primeiro, depois do mais recente ao mais antigo")
    @GetMapping
    fun listarTodos(): ResponseEntity<List<AvisoResponse>> {
        return ResponseEntity.ok(avisoService.listarTodos())
    }

    @Operation(summary = "Criar um novo aviso (Apenas Moderadores)")
    @PostMapping
    fun criar(
        @UsuarioLogado usuarioId: Long,
        @Valid @RequestBody request: AvisoRequest
    ): ResponseEntity<AvisoResponse> {
        val criado = avisoService.criar(usuarioId, request)
        return ResponseEntity.ok(criado)
    }

    @Operation(summary = "Editar um aviso existente (Apenas Moderadores)")
    @PutMapping("/{id}")
    fun atualizar(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long,
        @Valid @RequestBody request: AvisoRequest
    ): ResponseEntity<AvisoResponse> {
        val atualizado = avisoService.atualizar(id, usuarioId, request)
        return ResponseEntity.ok(atualizado)
    }

    @Operation(summary = "Excluir um aviso (Apenas Moderadores)")
    @DeleteMapping("/{id}")
    fun deletar(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long
    ): ResponseEntity<Void> {
        avisoService.deletar(id, usuarioId)
        return ResponseEntity.noContent().build()
    }
}