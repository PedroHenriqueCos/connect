package br.uerj.connect.repository

import br.uerj.connect.model.Topico
import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository

@Repository
interface TopicoRepository : JpaRepository<Topico, Long> {
    fun findByCategoriaIdOrderByDataCriacaoDesc(categoriaId: Long): List<Topico>
    fun existsByCategoriaId(categoriaId: Long): Boolean

    // Traz autor e categoria na mesma consulta
    @EntityGraph(attributePaths = ["autor", "categoria"])
    fun findAllByOrderByDataCriacaoDesc(): List<Topico>

    // Bloqueia a linha do tópico até o fim da transação, para que cliques simultâneos sejam tratados um de cada vez
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Topico t where t.id = :id")
    fun buscarPorIdComBloqueio(@Param("id") id: Long): Topico?
}