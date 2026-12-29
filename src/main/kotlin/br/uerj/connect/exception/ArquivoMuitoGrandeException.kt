package br.uerj.connect.exception

// Lançada quando o arquivo enviado passa do tamanho permitido (resposta 413)
class ArquivoMuitoGrandeException(message: String) : RuntimeException(message)
