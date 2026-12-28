package br.uerj.connect.controller

import br.uerj.connect.dto.AtualizarTopicoRequest
import br.uerj.connect.dto.CriarTopicoRequest
import br.uerj.connect.dto.TopicoResponse
import br.uerj.connect.service.TopicoService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/topicos")
@CrossOrigin(origins = ["*"])
class TopicoController(
    private val topicoService: TopicoService
) {

    @GetMapping
    fun listar(@RequestParam(required = false) usuarioId: Long?): ResponseEntity<List<TopicoResponse>> {
        val topicos = topicoService.listarTodos(usuarioId)
        return ResponseEntity.ok(topicos)
    }

    @GetMapping("/salvos")
    fun listarSalvos(@RequestParam usuarioId: Long): ResponseEntity<List<TopicoResponse>> {
        return ResponseEntity.ok(topicoService.listarSalvos(usuarioId))
    }

    @PostMapping
    fun criar(@Valid @RequestBody request: CriarTopicoRequest): ResponseEntity<TopicoResponse> {
        val novoTopico = topicoService.criar(request)
        return ResponseEntity.status(HttpStatus.CREATED).body(novoTopico)
    }

    @PutMapping("/{id}")
    fun atualizar(
        @PathVariable id: Long,
        @RequestParam solicitanteId: Long,
        @Valid @RequestBody request: AtualizarTopicoRequest
    ): ResponseEntity<TopicoResponse> {
        return ResponseEntity.ok(topicoService.atualizar(id, solicitanteId, request))
    }

    @PostMapping("/{id}/curtir")
    fun alternarCurtida(
        @PathVariable id: Long,
        @RequestParam usuarioId: Long
    ): ResponseEntity<TopicoResponse> {
        return ResponseEntity.ok(topicoService.alternarCurtida(id, usuarioId))
    }

    @PostMapping("/{id}/salvar")
    fun alternarSalvamento(
        @PathVariable id: Long,
        @RequestParam usuarioId: Long
    ): ResponseEntity<TopicoResponse> {
        return ResponseEntity.ok(topicoService.alternarSalvamento(id, usuarioId))
    }

    @DeleteMapping("/{id}")
    fun deletarTopico(
        @PathVariable id: Long,
        @RequestParam solicitanteId: Long
    ): ResponseEntity<Void> {
        topicoService.deletarTopico(id, solicitanteId)
        return ResponseEntity.noContent().build()
    }
}