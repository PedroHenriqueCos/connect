package br.uerj.connect.exception

// Lançada quando o usuário não tem permissão para a ação solicitada (resposta 403)
class AcessoNegadoException(message: String) : RuntimeException(message)
