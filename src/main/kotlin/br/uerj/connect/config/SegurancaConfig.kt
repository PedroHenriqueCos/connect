package br.uerj.connect.config

import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder
import org.springframework.security.crypto.password.PasswordEncoder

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
}