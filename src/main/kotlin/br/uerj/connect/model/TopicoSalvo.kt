package br.uerj.connect.model

import jakarta.persistence.*
import java.time.LocalDateTime

// Tabela associativa (N:N): registra qual usuário salvou qual tópico.
// A restrição de unicidade impede registros repetidos do mesmo usuário no mesmo tópico.
@Entity
@Table(
    name = "tb_topicos_salvos",
    uniqueConstraints = [UniqueConstraint(columnNames = ["usuario_id", "topico_id"])]
)
data class TopicoSalvo(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    val id: Long = 0,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id", nullable = false)
    val usuario: Usuario,

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "topico_id", nullable = false)
    val topico: Topico,

    @Column(name = "data_salvamento", nullable = false)
    val dataSalvamento: LocalDateTime = LocalDateTime.now()
)
