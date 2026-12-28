package br.uerj.connect.repository

import br.uerj.connect.model.Aviso
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository

@Repository
interface AvisoRepository : JpaRepository<Aviso, Long> {
    // Destacados primeiro; em cada grupo, do mais novo ao mais antigo. Traz o autor na mesma consulta
    @EntityGraph(attributePaths = ["autor"])
    fun findAllByOrderByDestaqueDescDataCriacaoDescIdDesc(): List<Aviso>
}