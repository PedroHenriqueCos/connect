package br.uerj.connect.exception

// Lançada quando a ação conflita com os dados já cadastrados (resposta 409)
class ConflitoException(message: String) : RuntimeException(message)
