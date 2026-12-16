package br.uerj.connect.dto

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class CadastroUsuarioRequest(
    @field:NotBlank val nome: String,
    @field:Email @field:NotBlank val email: String,
    @field:NotBlank val matricula: String,
    @field:NotBlank val senha: String,
    @field:NotBlank val curso: String
)

data class ConfirmarCadastroRequest(
    @field:Email @field:NotBlank val email: String,
    @field:NotBlank @field:Size(min = 6, max = 6, message = "O código deve ter 6 dígitos.") val codigo: String
)

data class LoginRequest(
    @field:Email @field:NotBlank val email: String,
    @field:NotBlank val senha: String
)

data class UsuarioResponse(
    val id: Long,
    val nome: String,
    val email: String,
    val matricula: String,
    val curso: String,
    val campus: String? = null,
    val bio: String? = null,
    val fotoUrl: String? = null,
    val bannerUrl: String? = null,
    val role: String
)