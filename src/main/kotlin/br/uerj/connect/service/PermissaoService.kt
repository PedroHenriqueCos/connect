package br.uerj.connect.service

import br.uerj.connect.exception.AcessoNegadoException
import br.uerj.connect.exception.NaoEncontradoException
import br.uerj.connect.model.Papel
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.UsuarioRepository
import org.springframework.stereotype.Service

// Reúne as regras de acesso usadas pelos demais services, sempre com o papel atual gravado no banco
@Service
class PermissaoService(
    private val usuarioRepository: UsuarioRepository
) {

    fun buscarUsuario(id: Long): Usuario =
        usuarioRepository.findById(id).orElseThrow { NaoEncontradoException("Usuário não encontrado.") }

    fun exigirModerador(usuarioId: Long, mensagem: String): Usuario {
        val usuario = buscarUsuario(usuarioId)
        if (usuario.role != Papel.MODERADOR) {
            throw AcessoNegadoException(mensagem)
        }
        return usuario
    }

    fun exigirAutorOuModerador(usuarioId: Long, autorId: Long, mensagem: String) {
        if (usuarioId != autorId) {
            exigirModerador(usuarioId, mensagem)
        }
    }
}
