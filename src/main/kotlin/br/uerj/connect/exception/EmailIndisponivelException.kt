package br.uerj.connect.exception

// Lançada quando o serviço de e-mail não consegue enviar a mensagem (resposta 503)
class EmailIndisponivelException(message: String) : RuntimeException(message)
