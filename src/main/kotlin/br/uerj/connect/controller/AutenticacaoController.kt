package br.uerj.connect.controller

import br.uerj.connect.dto.CadastroUsuarioRequest
import br.uerj.connect.dto.ConfirmarCadastroRequest
import br.uerj.connect.dto.LoginRequest
import br.uerj.connect.dto.SessaoResponse
import br.uerj.connect.service.AutenticacaoService
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.tags.Tag
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*

@Tag(name = "Autenticação", description = "Endpoints para cadastro e autenticação de alunos")
@RestController
@RequestMapping("/api/auth")
class AutenticacaoController(
    private val authService: AutenticacaoService
) {

    @Operation(summary = "Solicitar código de verificação de 6 dígitos por e-mail para cadastro")
    @PostMapping("/solicitar-codigo")
    fun solicitarCodigo(@Valid @RequestBody request: CadastroUsuarioRequest): ResponseEntity<Any> {
        authService.solicitarCodigoCadastro(request)
        val resposta = mapOf("mensagem" to "Código de verificação enviado para ${request.email.trim().lowercase()}.")
        return ResponseEntity.ok(resposta)
    }

    @Operation(summary = "Confirmar código de 6 dígitos, concluir o cadastro e receber o token de acesso")
    @PostMapping("/confirmar-cadastro")
    fun confirmarCadastro(@Valid @RequestBody request: ConfirmarCadastroRequest): ResponseEntity<SessaoResponse> {
        val sessao = authService.confirmarCadastro(request)
        return ResponseEntity.status(HttpStatus.CREATED).body(sessao)
    }

    @Operation(summary = "Autenticar no Connect UERJ e receber o token de acesso")
    @PostMapping("/login")
    fun login(@Valid @RequestBody request: LoginRequest): ResponseEntity<SessaoResponse> {
        return ResponseEntity.ok(authService.autenticar(request))
    }
}