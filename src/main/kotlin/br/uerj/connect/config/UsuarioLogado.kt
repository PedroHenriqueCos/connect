package br.uerj.connect.config

import io.swagger.v3.oas.annotations.Parameter
import org.springframework.security.core.annotation.AuthenticationPrincipal

// Usuário identificado pelo token da requisição
data class UsuarioAutenticado(val id: Long)

// Entrega ao controller o ID do usuário do token. Nunca vem da URL nem do corpo da requisição
@Target(AnnotationTarget.VALUE_PARAMETER)
@Retention(AnnotationRetention.RUNTIME)
@Parameter(hidden = true)
@AuthenticationPrincipal(expression = "id")
annotation class UsuarioLogado
