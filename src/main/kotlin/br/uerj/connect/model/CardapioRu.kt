package br.uerj.connect.model

import jakarta.persistence.*
import java.time.LocalDateTime

@Entity
@Table(name = "tb_cardapio_ru")
data class CardapioRu(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    val id: Long = 0,

    @Column(nullable = false, unique = true)
    val diaSemana: String, // 'Segunda-feira', 'Terça-feira', etc.

    @Column(nullable = false)
    val ordemDia: Int, // 1 para Segunda, 2 para Terça...

    // Almoço
    @Column(nullable = false)
    val almocoPratoPrincipal: String,
    @Column(nullable = false)
    val almocoOpcaoVegana: String,
    @Column(nullable = false)
    val almocoGuarnicao: String,
    @Column(nullable = false)
    val almocoAcompanhamentos: String,
    @Column(nullable = false)
    val almocoSalada: String,
    @Column(nullable = false)
    val almocoSobremesa: String,

    // Jantar
    @Column(nullable = false)
    val jantarPratoPrincipal: String,
    @Column(nullable = false)
    val jantarOpcaoVegana: String,
    @Column(nullable = false)
    val jantarGuarnicao: String,
    @Column(nullable = false)
    val jantarAcompanhamentos: String,
    @Column(nullable = false)
    val jantarSalada: String,
    @Column(nullable = false)
    val jantarSobremesa: String,

    // Metadados
    // Nome gravado na atualização; é o único dado de autoria nos registros antigos e nos iniciais
    @Column(nullable = false)
    val auditadoPor: String = "Moderação UERJ-ZO",

    // Texto livre dos registros antigos, mantido só por compatibilidade: a data real fica em atualizadoEm
    @Column(nullable = false)
    val auditadoEm: String = "Hoje às 11:00",

    // Data e hora registradas pelo servidor (nulas até a primeira atualização feita por um moderador)
    @Column(nullable = true)
    val atualizadoEm: LocalDateTime? = null,

    // Moderador que fez a última atualização
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", nullable = true)
    val moderador: Usuario? = null,

    @Column(nullable = false)
    val confirmacoes: Int = 0,

    // Valor fixo de exemplo: a coluna foi mantida, mas não é enviada nem exibida
    @Column(nullable = false)
    val statusFila: String = "Moderada (~15 min)"
)