package br.uerj.connect.controller

import br.uerj.connect.config.UsuarioLogado
import br.uerj.connect.dto.ComentarioResponse
import br.uerj.connect.dto.CriarComentarioRequest
import br.uerj.connect.service.ComentarioService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/topicos/{topicoId}/comentarios")
class ComentarioController(
    private val comentarioService: ComentarioService
) {

    @GetMapping
    fun listarComentarios(@PathVariable topicoId: Long): ResponseEntity<List<ComentarioResponse>> {
        val comentarios = comentarioService.listarPorTopico(topicoId)
        return ResponseEntity.ok(comentarios)
    }

    @PostMapping
    fun criarComentario(
        @PathVariable topicoId: Long,
        @UsuarioLogado usuarioId: Long,
        @Valid @RequestBody request: CriarComentarioRequest
    ): ResponseEntity<ComentarioResponse> {
        val novoComentario = comentarioService.criarComentario(topicoId, usuarioId, request)
        return ResponseEntity.status(HttpStatus.CREATED).body(novoComentario)
    }

    @DeleteMapping("/{comentarioId}")
    fun deletarComentario(
        @PathVariable topicoId: Long,
        @PathVariable comentarioId: Long,
        @UsuarioLogado usuarioId: Long
    ): ResponseEntity<Void> {
        comentarioService.deletarComentario(topicoId, comentarioId, usuarioId)
        return ResponseEntity.noContent().build()
    }
}