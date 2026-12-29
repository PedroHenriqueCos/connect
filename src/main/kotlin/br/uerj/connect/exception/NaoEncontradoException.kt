package br.uerj.connect.exception

// Lançada quando o registro solicitado não existe (resposta 404)
class NaoEncontradoException(message: String) : RuntimeException(message)
