package br.uerj.connect.model

import jakarta.persistence.*
import org.hibernate.annotations.ColumnDefault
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

    // Nome gravado na publicação; é o único dado de autoria nos avisos antigos e nos iniciais
    @Column(nullable = false)
    val autorNome: String,

    // Usuário que publicou (nulo nos avisos antigos e nos iniciais)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", nullable = true)
    val autor: Usuario? = null,

    // O padrão no banco permite criar a coluna em uma tabela que já tem avisos
    @Column(nullable = false)
    @ColumnDefault("false")
    val destaque: Boolean = false,

    @Column(nullable = false)
    val dataCriacao: LocalDateTime = LocalDateTime.now(),

    val dataAtualizacao: LocalDateTime? = null
)