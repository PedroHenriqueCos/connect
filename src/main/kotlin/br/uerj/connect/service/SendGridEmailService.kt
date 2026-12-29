package br.uerj.connect.service

import br.uerj.connect.exception.EmailIndisponivelException
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Service
import org.springframework.web.util.HtmlUtils
import tools.jackson.databind.ObjectMapper
import java.io.IOException
import java.net.URI
import java.net.http.HttpClient
import java.net.http.HttpRequest
import java.net.http.HttpResponse
import java.time.Duration

@Service
class SendGridEmailService(
    private val objectMapper: ObjectMapper,
    @Value("\${sendgrid.api.key}")
    private val apiKey: String,
    @Value("\${sendgrid.from.email}")
    private val fromEmail: String,
    @Value("\${sendgrid.api.url:https://api.sendgrid.com/v3/mail/send}")
    private val apiUrl: String
) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val httpClient: HttpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build()

    fun enviarCodigoVerificacao(destinatarioEmail: String, nomeAluno: String, codigoOtp: String) {
        if (apiKey.isBlank() || fromEmail.isBlank()) {
            log.error("Credenciais do SendGrid não configuradas no ambiente.")
            throw emailIndisponivel()
        }

        // O nome é digitado por quem se cadastra: sem o escape, poderia inserir HTML no e-mail
        val nomeSeguro = HtmlUtils.htmlEscape(nomeAluno, "UTF-8")

        val htmlConteudo = """
            <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
              <div style="background-color: #003366; padding: 24px; text-align: center;">
                <h1 style="color: #ffffff; margin: 0; font-size: 20px;">Connect UERJ</h1>
                <p style="color: #facc15; margin: 6px 0 0; font-size: 12px; font-weight: bold;">Verificação de Cadastro Acadêmico</p>
              </div>
              <div style="padding: 28px 24px; background-color: #ffffff; color: #1e293b;">
                <p style="font-size: 15px; margin-top: 0;">Olá, <strong>$nomeSeguro</strong>! Boas-vindas ao <strong>Connect UERJ</strong>.</p>
                <p style="font-size: 14px; line-height: 1.6; color: #334155;">
                  Falta pouco para você acessar nossa plataforma colaborativa e acompanhar fóruns, avisos acadêmicos, cardápio do RU e materiais compartilhados pelos estudantes.
                </p>
                <p style="font-size: 14px; line-height: 1.5; color: #334155;">
                  Digite o código de verificação abaixo na tela de cadastro para confirmar seu e-mail:
                </p>
                <div style="margin: 24px 0; text-align: center;">
                  <span style="display: inline-block; background-color: #f8fafc; border: 2px dashed #003366; border-radius: 12px; padding: 14px 28px; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #003366;">
                    $codigoOtp
                  </span>
                </div>
                <p style="font-size: 12px; line-height: 1.5; color: #64748b; margin-bottom: 0;">
                  Por segurança, este código é pessoal e expira em <strong>10 minutos</strong>. Caso você não tenha iniciado este cadastro, basta desconsiderar esta mensagem.
                </p>
              </div>
              <div style="background-color: #f8fafc; padding: 14px 24px; text-align: center; border-top: 1px solid #e2e8f0;">
                <p style="font-size: 11px; color: #94a3b8; margin: 0;">
                  Connect UERJ • Comunidade Acadêmica
                </p>
              </div>
            </div>
        """.trimIndent()

        val payload = mapOf(
            "personalizations" to listOf(
                mapOf(
                    "to" to listOf(mapOf("email" to destinatarioEmail, "name" to nomeAluno)),
                    "subject" to "Seu código de verificação Connect UERJ: $codigoOtp"
                )
            ),
            "from" to mapOf(
                "email" to fromEmail,
                "name" to "Connect UERJ"
            ),
            "content" to listOf(
                mapOf(
                    "type" to "text/html",
                    "value" to htmlConteudo
                )
            )
        )

        val jsonBody = objectMapper.writeValueAsString(payload)

        val request = HttpRequest.newBuilder()
            .uri(URI.create(apiUrl))
            .timeout(Duration.ofSeconds(20))
            .header("Authorization", "Bearer $apiKey")
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
            .build()

        val response = try {
            httpClient.send(request, HttpResponse.BodyHandlers.ofString())
        } catch (ex: IOException) {
            log.error("Falha ao conectar ao SendGrid", ex)
            throw emailIndisponivel()
        }

        // O detalhe da falha fica só no log do servidor
        if (response.statusCode() !in 200..299) {
            log.error("SendGrid recusou o e-mail de verificação (status {}): {}", response.statusCode(), response.body())
            throw emailIndisponivel()
        }
    }

    private fun emailIndisponivel() =
        EmailIndisponivelException("Não foi possível enviar o e-mail de verificação. Tente novamente em alguns minutos.")
}