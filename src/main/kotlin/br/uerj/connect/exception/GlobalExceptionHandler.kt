package br.uerj.connect.exception

import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class GlobalExceptionHandler {

    @ExceptionHandler(IllegalArgumentException::class)
    fun handleIllegalArgument(ex: IllegalArgumentException) =
        ResponseEntity
            .status(HttpStatus.BAD_REQUEST)
            .body(mapOf("message" to (ex.message ?: "Dados inválidos na requisição.")))

    @ExceptionHandler(AcessoNegadoException::class)
    fun handleAcessoNegado(ex: AcessoNegadoException) =
        ResponseEntity
            .status(HttpStatus.FORBIDDEN)
            .body(mapOf("message" to ex.message))

    @ExceptionHandler(ConflitoException::class)
    fun handleConflito(ex: ConflitoException) =
        ResponseEntity
            .status(HttpStatus.CONFLICT)
            .body(mapOf("message" to ex.message))

    @ExceptionHandler(MethodArgumentNotValidException::class)
    fun handleValidationErrors(ex: MethodArgumentNotValidException) =
        ResponseEntity
            .status(HttpStatus.BAD_REQUEST)
            .body(
                mapOf(
                    "message" to (
                        ex.bindingResult.fieldErrors.firstOrNull()?.defaultMessage
                            ?: "Preencha todos os campos obrigatórios corretamente."
                    )
                )
            )
}