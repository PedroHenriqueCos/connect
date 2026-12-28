package br.uerj.connect.model

import jakarta.persistence.*

@Entity
@Table(name = "tb_categorias")
data class Categoria(
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    val id: Long = 0,

    @Column(nullable = false, unique = true)
    val nome: String,

    @Column(nullable = false)
    val descricao: String,

    // Cor no formato #RRGGBB (nula em registros anteriores à criação do campo)
    @Column(nullable = true, length = 7)
    val cor: String? = null
) {
    companion object {
        const val COR_PADRAO = "#64748B"
    }
}
