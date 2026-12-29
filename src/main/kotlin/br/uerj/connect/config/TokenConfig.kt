package br.uerj.connect.config

import com.nimbusds.jose.jwk.source.ImmutableSecret
import com.nimbusds.jose.proc.SecurityContext
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwtDecoder
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtIssuerValidator
import org.springframework.security.oauth2.jwt.JwtTimestampValidator
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder
import java.time.Clock
import java.time.Duration
import javax.crypto.SecretKey
import javax.crypto.spec.SecretKeySpec

// Chave e regras usadas para assinar e conferir os tokens de acesso (JWT com HS256)
@Configuration
class TokenConfig(
    @Value("\${app.jwt.segredo:}") segredo: String
) {

    private val chave: SecretKey = criarChave(segredo)

    @Bean
    fun relogio(): Clock = Clock.systemUTC()

    @Bean
    fun jwtEncoder(): JwtEncoder = NimbusJwtEncoder(ImmutableSecret<SecurityContext>(chave))

    @Bean
    fun jwtDecoder(): JwtDecoder {
        val decoder = NimbusJwtDecoder.withSecretKey(chave).macAlgorithm(MacAlgorithm.HS256).build()
        decoder.setJwtValidator(
            DelegatingOAuth2TokenValidator(JwtTimestampValidator(Duration.ZERO), JwtIssuerValidator(EMISSOR))
        )
        return decoder
    }

    companion object {
        const val EMISSOR = "connect-uerj"
        private const val TAMANHO_MINIMO = 32

        private fun criarChave(segredo: String): SecretKey {
            val bytes = segredo.trim().toByteArray()
            check(bytes.size >= TAMANHO_MINIMO) {
                "Defina a variável JWT_SECRET no arquivo .env com uma chave aleatória de pelo menos $TAMANHO_MINIMO caracteres."
            }
            return SecretKeySpec(bytes, "HmacSHA256")
        }
    }
}
