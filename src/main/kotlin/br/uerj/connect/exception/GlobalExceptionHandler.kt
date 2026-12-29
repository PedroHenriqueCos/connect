package br.uerj.connect.exception

import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.http.HttpStatusCode
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.ErrorResponse
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException
import org.springframework.web.multipart.MaxUploadSizeExceededException
import org.springframework.web.multipart.MultipartException

@RestControllerAdvice
class GlobalExceptionHandler {

    private val log = LoggerFactory.getLogger(javaClass)

    @ExceptionHandler(IllegalArgumentException::class)
    fun handleIllegalArgument(ex: IllegalArgumentException) =
        erro(HttpStatus.BAD_REQUEST, ex.message ?: DADOS_INVALIDOS)

    @ExceptionHandler(CredenciaisInvalidasException::class)
    fun handleCredenciaisInvalidas(ex: CredenciaisInvalidasException) = erro(HttpStatus.UNAUTHORIZED, ex.message)

    @ExceptionHandler(AcessoNegadoException::class)
    fun handleAcessoNegado(ex: AcessoNegadoException) = erro(HttpStatus.FORBIDDEN, ex.message)

    @ExceptionHandler(NaoEncontradoException::class)
    fun handleNaoEncontrado(ex: NaoEncontradoException) = erro(HttpStatus.NOT_FOUND, ex.message)

    @ExceptionHandler(ConflitoException::class)
    fun handleConflito(ex: ConflitoException) = erro(HttpStatus.CONFLICT, ex.message)

    @ExceptionHandler(ArquivoMuitoGrandeException::class)
    fun handleArquivoMuitoGrande(ex: ArquivoMuitoGrandeException) = erro(HttpStatus.CONTENT_TOO_LARGE, ex.message)

    // Lançada pelo próprio Spring, antes de o arquivo chegar ao controller
    @ExceptionHandler(MaxUploadSizeExceededException::class)
    fun handleLimiteDeUpload() =
        erro(HttpStatus.CONTENT_TOO_LARGE, "O arquivo enviado é maior que o tamanho permitido.")

    @ExceptionHandler(LimiteExcedidoException::class)
    fun handleLimiteExcedido(ex: LimiteExcedidoException) = erro(HttpStatus.TOO_MANY_REQUESTS, ex.message)

    @ExceptionHandler(EmailIndisponivelException::class)
    fun handleEmailIndisponivel(ex: EmailIndisponivelException) = erro(HttpStatus.SERVICE_UNAVAILABLE, ex.message)

    @ExceptionHandler(MethodArgumentNotValidException::class)
    fun handleValidationErrors(ex: MethodArgumentNotValidException) = erro(
        HttpStatus.BAD_REQUEST,
        ex.bindingResult.fieldErrors.firstOrNull()?.defaultMessage
            ?: "Preencha todos os campos obrigatórios corretamente."
    )

    @ExceptionHandler(
        HttpMessageNotReadableException::class,
        MethodArgumentTypeMismatchException::class,
        MultipartException::class
    )
    fun handleRequisicaoInvalida() = erro(HttpStatus.BAD_REQUEST, DADOS_INVALIDOS)

    // Demais erros: mantém o código definido pelo Spring e nunca mostra detalhes internos ao usuário
    @ExceptionHandler(Exception::class)
    fun handleDemaisErros(ex: Exception): ResponseEntity<Map<String, String?>> {
        val status = (ex as? ErrorResponse)?.statusCode ?: HttpStatus.INTERNAL_SERVER_ERROR
        if (status.is5xxServerError) {
            log.error("Erro inesperado ao atender a requisição", ex)
        }

        val mensagem = when (status.value()) {
            404 -> "Endereço não encontrado."
            405 -> "Esta ação não está disponível neste endereço."
            415 -> "O formato dos dados enviados não é aceito."
            in 400..499 -> DADOS_INVALIDOS
            else -> "Ocorreu um erro inesperado. Tente novamente."
        }
        return erro(status, mensagem)
    }

    private fun erro(status: HttpStatusCode, mensagem: String?): ResponseEntity<Map<String, String?>> =
        ResponseEntity.status(status).body(mapOf("message" to mensagem))

    private companion object {
        const val DADOS_INVALIDOS = "Dados inválidos na requisição."
    }
}
