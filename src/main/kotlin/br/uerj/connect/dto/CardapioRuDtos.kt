package br.uerj.connect.dto

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Pattern
import jakarta.validation.constraints.Size
import java.time.LocalDateTime

data class RefeicaoDto(
    val mainDish: String,
    val veganOption: String,
    val garnish: String,
    val sideDishes: String,
    val salad: String,
    val dessert: String
)

data class CardapioRuResponse(
    val id: Long,
    val day: String,
    val order: Int,
    val lunch: RefeicaoDto,
    val dinner: RefeicaoDto,
    val lastUpdatedBy: String,
    val lastUpdatedAt: LocalDateTime?, // Nulo quando não há data real registrada
    val confirmations: Int,
    val queueStatus: String
)

data class AtualizarRefeicaoRequest(
    @field:Pattern(regexp = "lunch|dinner", message = "Informe a refeição: almoço (lunch) ou jantar (dinner).")
    val mealType: String,

    @field:NotBlank(message = "Preencha o campo prato principal.")
    @field:Size(max = 255, message = "O campo prato principal deve ter no máximo 255 caracteres.")
    val mainDish: String,

    @field:NotBlank(message = "Preencha o campo opção vegetariana.")
    @field:Size(max = 255, message = "O campo opção vegetariana deve ter no máximo 255 caracteres.")
    val veganOption: String,

    @field:NotBlank(message = "Preencha o campo guarnição.")
    @field:Size(max = 255, message = "O campo guarnição deve ter no máximo 255 caracteres.")
    val garnish: String,

    @field:NotBlank(message = "Preencha o campo acompanhamentos.")
    @field:Size(max = 255, message = "O campo acompanhamentos deve ter no máximo 255 caracteres.")
    val sideDishes: String,

    @field:NotBlank(message = "Preencha o campo salada.")
    @field:Size(max = 255, message = "O campo salada deve ter no máximo 255 caracteres.")
    val salad: String,

    @field:NotBlank(message = "Preencha o campo sobremesa.")
    @field:Size(max = 255, message = "O campo sobremesa deve ter no máximo 255 caracteres.")
    val dessert: String
)