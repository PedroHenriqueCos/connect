package br.uerj.connect

import br.uerj.connect.config.UsuarioAutenticado
import br.uerj.connect.exception.GlobalExceptionHandler
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.RequestPostProcessor
import org.springframework.test.web.servlet.setup.MockMvcBuilders

// Monta só o controller informado, sem o filtro de segurança (testado em SegurancaApiTest)
fun criarMvc(controller: Any): MockMvc = MockMvcBuilders.standaloneSetup(controller)
    .setControllerAdvice(GlobalExceptionHandler())
    .setCustomArgumentResolvers(AuthenticationPrincipalArgumentResolver())
    .build()

// Simula a requisição de um usuário já identificado pelo token
fun comoUsuario(id: Long) = RequestPostProcessor { requisicao ->
    SecurityContextHolder.getContext().authentication =
        UsernamePasswordAuthenticationToken.authenticated(UsuarioAutenticado(id), null, emptyList())
    requisicao
}
