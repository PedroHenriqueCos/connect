package br.uerj.connect.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size

data class CategoriaRequest(
    @field:NotBlank(message = "O nome da categoria é obrigatório.")
    @field:Size(max = 40, message = "O nome deve ter no máximo 40 caracteres.")
    val nome: String,

    @field:NotBlank(message = "A descrição da categoria é obrigatória.")
    @field:Size(max = 255, message = "A descrição deve ter no máximo 255 caracteres.")
    val descricao: String,

    @field:Pattern(regexp = "^#[0-9A-Fa-f]{6}\$", message = "Informe uma cor válida, no formato #RRGGBB.")
    val cor: String
)

data class CategoriaResponse(
    val id: Long,
    val nome: String,
    val descricao: String,
    val cor: String
)
