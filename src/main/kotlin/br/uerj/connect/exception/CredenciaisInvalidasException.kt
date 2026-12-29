package br.uerj.connect.exception

// Lançada quando o e-mail ou a senha do login estão incorretos (resposta 401)
class CredenciaisInvalidasException(message: String) : RuntimeException(message)
