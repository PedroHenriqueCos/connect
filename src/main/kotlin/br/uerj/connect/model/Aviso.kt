package br.uerj.connect.model

import jakarta.persistence.*
import java.time.LocalDateTime

@Entity
@Table(name = "avisos")
data class Aviso(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    val id: Long = 0,

    @Column(nullable = false)
    val titulo: String,

    @Column(nullable = false, columnDefinition = "TEXT")
    val conteudo: String,

    @Column(nullable = false)
    val categoria: String = "Geral",

    @Column(nullable = false)
    val autorNome: String,

    @Column(nullable = false)
    val dataCriacao: LocalDateTime = LocalDateTime.now(),

    val dataAtualizacao: LocalDateTime? = null
)