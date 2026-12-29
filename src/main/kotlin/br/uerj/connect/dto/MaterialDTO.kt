package br.uerj.connect.dto

import br.uerj.connect.model.MaterialDisciplina
import br.uerj.connect.model.TipoMaterial
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.time.LocalDateTime

data class CriarMaterialRequest(
    @field:NotBlank(message = "Informe o título do material.")
    @field:Size(max = 255, message = "O título deve ter no máximo 255 caracteres.")
    val titulo: String,

    // Opcional: o aluno pode falar da disciplina sem ter link, arquivo ou foto
    @field:Size(max = 1000, message = "O link deve ter no máximo 1000 caracteres.")
    val url: String? = null,

    @field:NotBlank(message = "Informe a descrição.")
    val descricao: String? = null,

    @field:NotBlank(message = "Informe a disciplina do material.")
    @field:Size(max = 255, message = "O código da disciplina deve ter no máximo 255 caracteres.")
    val codigoDisciplina: String,

    val tipo: TipoMaterial = TipoMaterial.LINK
)

data class MaterialResponse(
    val id: Long,
    val titulo: String,
    val url: String?,
    val descricao: String?,
    val codigoDisciplina: String,
    val tipo: TipoMaterial,
    val autorId: Long,
    val nomeAutor: String,
    val dataCriacao: LocalDateTime
)

fun MaterialDisciplina.toResponse() = MaterialResponse(
    id = this.id,
    titulo = this.titulo,
    url = this.url.ifBlank { null },
    descricao = this.descricao,
    codigoDisciplina = this.codigoDisciplina,
    tipo = this.tipo,
    autorId = this.autor.id,
    nomeAutor = this.autor.nome,
    dataCriacao = this.dataCriacao
)