package br.uerj.connect.config

import br.uerj.connect.repository.UsuarioRepository
import jakarta.servlet.DispatcherType
import jakarta.servlet.http.HttpServletResponse
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.core.convert.converter.Converter
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.security.authentication.AbstractAuthenticationToken
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.config.annotation.web.builders.HttpSecurity
import org.springframework.security.config.http.SessionCreationPolicy
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException
import org.springframework.security.web.AuthenticationEntryPoint
import org.springframework.security.web.SecurityFilterChain
import org.springframework.security.web.access.AccessDeniedHandler
import org.springframework.web.cors.CorsConfiguration
import org.springframework.web.cors.CorsConfigurationSource
import org.springframework.web.cors.UrlBasedCorsConfigurationSource
import tools.jackson.databind.ObjectMapper

@Configuration
class SegurancaConfig {

    @Bean
    fun passwordEncoder(): PasswordEncoder {
        // Parâmetros recomendados pela OWASP para Argon2id:
        // saltLength = 16 bytes
        // hashLength = 32 bytes
        // parallelism = 1 thread
        // memory = 19456 KB (19 MiB)
        // iterations = 2
        return Argon2PasswordEncoder(16, 32, 1, 19456, 2)
    }

    // Toda a API exige login, exceto as rotas liberadas aqui.
    // As regras de autor e de moderador são conferidas nos services
    @Bean
    fun filtroDeSeguranca(
        http: HttpSecurity,
        usuarioRepository: UsuarioRepository,
        objectMapper: ObjectMapper,
        corsConfigurationSource: CorsConfigurationSource
    ): SecurityFilterChain {
        val semLogin = AuthenticationEntryPoint { _, response, ex ->
            val mensagem = if (ex is InvalidBearerTokenException) {
                "Sua sessão expirou. Entre novamente."
            } else {
                "Faça login para continuar."
            }
            response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
            responder(response, objectMapper, HttpStatus.UNAUTHORIZED, mensagem)
        }
        val semPermissao = AccessDeniedHandler { _, response, _ ->
            responder(response, objectMapper, HttpStatus.FORBIDDEN, "Você não tem permissão para esta ação.")
        }

        // O token só identifica o usuário. Ele é consultado no banco a cada requisição,
        // para que a mudança de papel ou a remoção da conta valha na hora
        val autenticar = Converter<Jwt, AbstractAuthenticationToken> { jwt ->
            val usuario = jwt.subject?.toLongOrNull()?.let { usuarioRepository.findById(it).orElse(null) }
                ?: throw InvalidBearerTokenException("Usuário do token não encontrado.")
            UsernamePasswordAuthenticationToken.authenticated(
                UsuarioAutenticado(usuario.id),
                null,
                listOf(SimpleGrantedAuthority("ROLE_${usuario.role}"))
            )
        }

        http
            .cors { it.configurationSource(corsConfigurationSource) }
            // Sem cookies de sessão: o token vai no cabeçalho, então não há risco de CSRF
            .csrf { it.disable() }
            .logout { it.disable() }
            .sessionManagement { it.sessionCreationPolicy(SessionCreationPolicy.STATELESS) }
            .authorizeHttpRequests {
                it.dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                it.requestMatchers(
                    HttpMethod.POST,
                    "/api/auth/solicitar-codigo", "/api/auth/confirmar-cadastro", "/api/auth/login"
                ).permitAll()
                it.requestMatchers(HttpMethod.GET, "/uploads/perfis/**").permitAll()
                it.requestMatchers(
                    HttpMethod.GET,
                    "/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs", "/v3/api-docs/**"
                ).permitAll()
                it.anyRequest().authenticated()
            }
            .exceptionHandling { it.authenticationEntryPoint(semLogin).accessDeniedHandler(semPermissao) }
            .oauth2ResourceServer { servidor ->
                servidor.authenticationEntryPoint(semLogin).accessDeniedHandler(semPermissao)
                servidor.jwt { it.jwtAuthenticationConverter(autenticar) }
            }

        return http.build()
    }

    // Só o endereço do front-end pode chamar a API pelo navegador
    @Bean
    fun corsConfigurationSource(
        @Value("\${app.cors.origens:http://localhost:5173}") origens: List<String>
    ): CorsConfigurationSource {
        val regras = CorsConfiguration().apply {
            allowedOrigins = origens.map { it.trim() }.filter { it.isNotEmpty() }
            allowedMethods = listOf("GET", "POST", "PUT", "PATCH", "DELETE")
            allowedHeaders = listOf(HttpHeaders.AUTHORIZATION, HttpHeaders.CONTENT_TYPE)
            maxAge = 3600
        }
        return UrlBasedCorsConfigurationSource().apply { registerCorsConfiguration("/**", regras) }
    }

    private fun responder(
        response: HttpServletResponse,
        objectMapper: ObjectMapper,
        status: HttpStatus,
        mensagem: String
    ) {
        response.status = status.value()
        response.contentType = MediaType.APPLICATION_JSON_VALUE
        response.characterEncoding = "UTF-8"
        response.writer.write(objectMapper.writeValueAsString(mapOf("message" to mensagem)))
    }
}
