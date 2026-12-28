package br.uerj.connect.repository

import br.uerj.connect.model.TopicoSalvo
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository

@Repository
interface TopicoSalvoRepository : JpaRepository<TopicoSalvo, Long> {
    fun findByUsuarioIdAndTopicoId(usuarioId: Long, topicoId: Long): TopicoSalvo?

    // Traz o tópico, o autor e a categoria na mesma consulta
    @EntityGraph(attributePaths = ["topico", "topico.autor", "topico.categoria"])
    fun findByUsuarioIdOrderByDataSalvamentoDesc(usuarioId: Long): List<TopicoSalvo>

    @Query("select r.topico.id from TopicoSalvo r where r.usuario.id = :usuarioId")
    fun buscarIdsDosTopicos(@Param("usuarioId") usuarioId: Long): Set<Long>

    @Modifying
    fun deleteAllByTopicoId(topicoId: Long)
}
