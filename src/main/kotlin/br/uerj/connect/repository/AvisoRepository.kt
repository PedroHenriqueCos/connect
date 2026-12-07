package br.uerj.connect.repository

import br.uerj.connect.model.Aviso
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository

@Repository
interface AvisoRepository : JpaRepository<Aviso, Long> {
    fun findAllByOrderByDataCriacaoDesc(): List<Aviso>
}