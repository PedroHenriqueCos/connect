package br.uerj.connect.dto

import br.uerj.connect.model.Usuario
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.time.Instant

data class CadastroUsuarioRequest(
    @field:NotBlank(message = "Informe o nome.")
    @field:Size(max = 255, message = "O nome deve ter no máximo 255 caracteres.")
    val nome: String,

    @field:NotBlank(message = "Informe o e-mail.")
    @field:Email(message = "Informe um e-mail válido.")
    @field:Size(max = 255, message = "O e-mail deve ter no máximo 255 caracteres.")
    val email: String,

    @field:NotBlank(message = "Informe a matrícula.")
    @field:Size(max = 255, message = "A matrícula deve ter no máximo 255 caracteres.")
    val matricula: String,

    @field:NotBlank(message = "Informe a senha.")
    val senha: String,

    @field:NotBlank(message = "Informe o curso.")
    @field:Size(max = 255, message = "O curso deve ter no máximo 255 caracteres.")
    val curso: String
)

data class ConfirmarCadastroRequest(
    @field:NotBlank(message = "Informe o e-mail.")
    @field:Email(message = "Informe um e-mail válido.")
    val email: String,

    @field:NotBlank(message = "Informe o código.")
    @field:Size(min = 6, max = 6, message = "O código deve ter 6 dígitos.")
    val codigo: String
)

data class LoginRequest(
    @field:NotBlank(message = "Informe o e-mail.")
    @field:Email(message = "Informe um e-mail válido.")
    val email: String,

    @field:NotBlank(message = "Informe a senha.")
    val senha: String
)

// Devolvida no login e na confirmação do cadastro
data class SessaoResponse(
    val token: String,
    val expiraEm: Instant,
    val usuario: UsuarioResponse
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

fun Usuario.toResponse() = UsuarioResponse(
    id = this.id,
    nome = this.nome,
    email = this.email,
    matricula = this.matricula,
    curso = this.curso,
    campus = this.campus,
    bio = this.bio,
    fotoUrl = this.fotoUrl,
    bannerUrl = this.bannerUrl,
    role = this.role
)
