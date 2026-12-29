package br.uerj.connect.service

import br.uerj.connect.config.TokenConfig
import org.springframework.beans.factory.annotation.Value
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwsHeader
import org.springframework.security.oauth2.jwt.JwtClaimsSet
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtEncoderParameters
import org.springframework.stereotype.Service
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.temporal.ChronoUnit

data class TokenGerado(val valor: String, val expiraEm: Instant)

@Service
class TokenService(
    private val jwtEncoder: JwtEncoder,
    private val relogio: Clock,
    @Value("\${app.jwt.validade-minutos:60}")
    private val validadeMinutos: Long
) {

    // O token guarda apenas o ID; nome e papel são sempre lidos do banco
    fun gerar(usuarioId: Long): TokenGerado {
        val agora = relogio.instant().truncatedTo(ChronoUnit.SECONDS)
        val expiraEm = agora.plus(Duration.ofMinutes(validadeMinutos))

        val dados = JwtClaimsSet.builder()
            .issuer(TokenConfig.EMISSOR)
            .subject(usuarioId.toString())
            .issuedAt(agora)
            .expiresAt(expiraEm)
            .build()
        val cabecalho = JwsHeader.with(MacAlgorithm.HS256).build()

        return TokenGerado(jwtEncoder.encode(JwtEncoderParameters.from(cabecalho, dados)).tokenValue, expiraEm)
    }
}
