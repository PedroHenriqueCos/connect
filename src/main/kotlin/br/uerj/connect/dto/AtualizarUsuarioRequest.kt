package br.uerj.connect.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class AtualizarUsuarioRequest(
    @field:NotBlank(message = "O nome é obrigatório")
    val nome: String,

    @field:NotBlank(message = "O curso é obrigatório")
    val curso: String,

    val campus: String? = null,

    @field:Size(max = 150, message = "A bio deve ter no máximo 150 caracteres")
    val bio: String? = null
)