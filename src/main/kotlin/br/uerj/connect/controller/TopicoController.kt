package br.uerj.connect.controller

import br.uerj.connect.config.UsuarioLogado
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
class TopicoController(
    private val topicoService: TopicoService
) {

    @GetMapping
    fun listar(@UsuarioLogado usuarioId: Long): ResponseEntity<List<TopicoResponse>> {
        val topicos = topicoService.listarTodos(usuarioId)
        return ResponseEntity.ok(topicos)
    }

    @GetMapping("/salvos")
    fun listarSalvos(@UsuarioLogado usuarioId: Long): ResponseEntity<List<TopicoResponse>> {
        return ResponseEntity.ok(topicoService.listarSalvos(usuarioId))
    }

    @PostMapping
    fun criar(
        @UsuarioLogado usuarioId: Long,
        @Valid @RequestBody request: CriarTopicoRequest
    ): ResponseEntity<TopicoResponse> {
        val novoTopico = topicoService.criar(usuarioId, request)
        return ResponseEntity.status(HttpStatus.CREATED).body(novoTopico)
    }

    @PutMapping("/{id}")
    fun atualizar(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long,
        @Valid @RequestBody request: AtualizarTopicoRequest
    ): ResponseEntity<TopicoResponse> {
        return ResponseEntity.ok(topicoService.atualizar(id, usuarioId, request))
    }

    @PostMapping("/{id}/curtir")
    fun alternarCurtida(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long
    ): ResponseEntity<TopicoResponse> {
        return ResponseEntity.ok(topicoService.alternarCurtida(id, usuarioId))
    }

    @PostMapping("/{id}/salvar")
    fun alternarSalvamento(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long
    ): ResponseEntity<TopicoResponse> {
        return ResponseEntity.ok(topicoService.alternarSalvamento(id, usuarioId))
    }

    @DeleteMapping("/{id}")
    fun deletarTopico(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long
    ): ResponseEntity<Void> {
        topicoService.deletarTopico(id, usuarioId)
        return ResponseEntity.noContent().build()
    }
}