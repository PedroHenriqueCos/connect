package br.uerj.connect.controller

import br.uerj.connect.config.UsuarioLogado
import br.uerj.connect.dto.AtualizarUsuarioRequest
import br.uerj.connect.dto.UsuarioResponse
import br.uerj.connect.service.UsuarioService
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.tags.Tag
import jakarta.validation.Valid
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile

@Tag(name = "Usuários", description = "Endpoints para gerenciamento do perfil do usuário")
@RestController
@RequestMapping("/api/usuarios")
class UsuarioController(
    private val usuarioService: UsuarioService
) {

    @Operation(summary = "Obter os dados atuais do usuário do token")
    @GetMapping("/eu")
    fun obterUsuarioLogado(@UsuarioLogado usuarioId: Long): ResponseEntity<UsuarioResponse> {
        return ResponseEntity.ok(usuarioService.buscarPorId(usuarioId))
    }

    @Operation(summary = "Listar todos os usuários cadastrados (Apenas Moderadores)")
    @GetMapping
    fun listarUsuarios(
        @UsuarioLogado usuarioId: Long
    ): ResponseEntity<List<UsuarioResponse>> {
        val usuarios = usuarioService.listarTodosUsuarios(usuarioId)
        return ResponseEntity.ok(usuarios)
    }

    @Operation(summary = "Atualizar informações do próprio perfil")
    @PutMapping("/{id}")
    fun atualizarPerfil(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long,
        @Valid @RequestBody request: AtualizarUsuarioRequest
    ): ResponseEntity<UsuarioResponse> {
        val usuarioAtualizado = usuarioService.atualizarPerfil(id, usuarioId, request)
        return ResponseEntity.ok(usuarioAtualizado)
    }

    @Operation(summary = "Atualizar foto e/ou banner do próprio perfil")
    @PostMapping("/{id}/imagens", consumes = [MediaType.MULTIPART_FORM_DATA_VALUE])
    fun atualizarImagens(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long,
        @RequestPart("foto", required = false) foto: MultipartFile?,
        @RequestPart("banner", required = false) banner: MultipartFile?
    ): ResponseEntity<UsuarioResponse> {
        val usuarioAtualizado = usuarioService.atualizarImagens(id, usuarioId, foto, banner)
        return ResponseEntity.ok(usuarioAtualizado)
    }

    @Operation(summary = "Promover aluno a Moderador (Apenas Moderadores)")
    @PatchMapping("/{id}/promover")
    fun concederModerador(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long
    ): ResponseEntity<UsuarioResponse> {
        val promovido = usuarioService.concederModerador(usuarioId, id)
        return ResponseEntity.ok(promovido)
    }

    @Operation(summary = "Remover permissão de Moderador (Apenas Moderadores)")
    @PatchMapping("/{id}/revogar-moderador")
    fun revogarModerador(
        @PathVariable id: Long,
        @UsuarioLogado usuarioId: Long
    ): ResponseEntity<UsuarioResponse> {
        val rebaixado = usuarioService.revogarModerador(usuarioId, id)
        return ResponseEntity.ok(rebaixado)
    }
}