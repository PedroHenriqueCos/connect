package br.uerj.connect.controller

import br.uerj.connect.service.ArquivoService
import org.springframework.core.io.Resource
import org.springframework.http.ContentDisposition
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import org.springframework.web.servlet.support.ServletUriComponentsBuilder

@RestController
@RequestMapping("/api/uploads")
class FileUploadController(
    private val arquivoService: ArquivoService
) {

    @PostMapping(consumes = [MediaType.MULTIPART_FORM_DATA_VALUE])
    fun fazerUpload(@RequestParam("file") file: MultipartFile): ResponseEntity<Map<String, String>> {
        val nome = arquivoService.salvarMaterial(file)

        // Endereço para baixar o arquivo; exige login, como o restante da API
        val url = ServletUriComponentsBuilder.fromCurrentContextPath()
            .path("/api/uploads/files/{nome}")
            .buildAndExpand(nome)
            .toUriString()

        return ResponseEntity.ok(mapOf("url" to url))
    }

    @GetMapping("/files/{fileName:.+}")
    fun obterArquivo(@PathVariable fileName: String): ResponseEntity<Resource> {
        val arquivo = arquivoService.abrirMaterial(fileName)
        val apresentacao = if (arquivo.abreNoNavegador) ContentDisposition.inline() else ContentDisposition.attachment()

        return ResponseEntity.ok()
            .contentType(arquivo.tipo)
            .header(HttpHeaders.CONTENT_DISPOSITION, apresentacao.filename(fileName).build().toString())
            .body(arquivo.conteudo)
    }
}
