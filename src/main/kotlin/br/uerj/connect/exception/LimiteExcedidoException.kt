package br.uerj.connect.exception

// Lançada quando o usuário excede o número de tentativas ou de envios permitidos (resposta 429)
class LimiteExcedidoException(message: String) : RuntimeException(message)
