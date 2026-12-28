package br.uerj.connect.repository

import br.uerj.connect.model.Comentario
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository

interface TotalComentarios {
    val topicoId: Long
    val total: Long
}

@Repository
interface ComentarioRepository : JpaRepository<Comentario, Long> {
    fun findByTopicoIdOrderByDataCriacaoAsc(topicoId: Long): List<Comentario>
    fun countByTopicoId(topicoId: Long): Long

    // Conta os comentários de todos os tópicos em uma única consulta (tópicos sem comentários não aparecem)
    @Query("select c.topico.id as topicoId, count(c) as total from Comentario c group by c.topico.id")
    fun contarPorTopico(): List<TotalComentarios>

    @Modifying
    fun deleteAllByTopicoId(topicoId: Long)
}