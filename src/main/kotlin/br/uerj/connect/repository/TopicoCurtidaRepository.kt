package br.uerj.connect.repository

import br.uerj.connect.model.TopicoCurtida
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository

@Repository
interface TopicoCurtidaRepository : JpaRepository<TopicoCurtida, Long> {
    fun findByUsuarioIdAndTopicoId(usuarioId: Long, topicoId: Long): TopicoCurtida?

    fun countByTopicoId(topicoId: Long): Long

    @Query("select r.topico.id from TopicoCurtida r where r.usuario.id = :usuarioId")
    fun buscarIdsDosTopicos(@Param("usuarioId") usuarioId: Long): Set<Long>

    @Modifying
    fun deleteAllByTopicoId(topicoId: Long)
}
