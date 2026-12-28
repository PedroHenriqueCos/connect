package br.uerj.connect.dto

import jakarta.validation.constraints.NotBlank
import java.time.LocalDateTime

data class AvisoRequest(
    @field:NotBlank(message = "O título do aviso é obrigatório.")
    val titulo: String,

    @field:NotBlank(message = "O conteúdo do aviso é obrigatório.")
    val conteudo: String,

    val categoria: String = "Geral",

    val destaque: Boolean = false
)

data class AvisoResponse(
    val id: Long,
    val titulo: String,
    val conteudo: String,
    val categoria: String,
    val autorNome: String,
    val autorId: Long?,
    val destaque: Boolean,
    val dataCriacao: LocalDateTime,
    val dataAtualizacao: LocalDateTime?
)