package br.uerj.connect.service

import br.uerj.connect.exception.ArquivoMuitoGrandeException
import br.uerj.connect.exception.NaoEncontradoException
import org.springframework.beans.factory.annotation.Value
import org.springframework.core.io.FileSystemResource
import org.springframework.core.io.Resource
import org.springframework.http.MediaType
import org.springframework.stereotype.Service
import org.springframework.web.multipart.MultipartFile
import java.nio.file.Files
import java.nio.file.InvalidPathException
import java.nio.file.Path
import java.nio.file.Paths
import java.util.UUID

data class ArquivoSalvo(val conteudo: Resource, val tipo: MediaType, val abreNoNavegador: Boolean)

// Valida, grava e lê os arquivos enviados: imagens de perfil (públicas) e materiais (exigem login)
@Service
class ArquivoService(
    @Value("\${app.upload.dir:uploads}") uploadDir: String
) {

    // Cada formato aceito, com a verificação do conteúdo: só trocar a extensão não basta
    private enum class Formato(
        val extensoes: Set<String>,
        val tipo: String,
        val imagem: Boolean,
        val confere: (ByteArray) -> Boolean
    ) {
        JPG(setOf("jpg", "jpeg"), "image/jpeg", true, { it.comecaCom(0xFF, 0xD8, 0xFF) }),
        PNG(setOf("png"), "image/png", true, { it.comecaCom(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A) }),
        GIF(setOf("gif"), "image/gif", true, { it.contemEm(0, "GIF87a") || it.contemEm(0, "GIF89a") }),
        WEBP(setOf("webp"), "image/webp", true, { it.contemEm(0, "RIFF") && it.contemEm(8, "WEBP") }),
        PDF(setOf("pdf"), "application/pdf", false, { it.contemEm(0, "%PDF-") }),
        DOC(
            setOf("doc"), "application/msword", false,
            { it.comecaCom(0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1) }
        ),
        DOCX(
            setOf("docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document", false,
            { it.comecaCom(0x50, 0x4B, 0x03, 0x04) }
        ),
        ZIP(setOf("zip"), "application/zip", false, { it.comecaCom(0x50, 0x4B, 0x03, 0x04) }),
        RAR(setOf("rar"), "application/vnd.rar", false, { it.comecaCom(0x52, 0x61, 0x72, 0x21, 0x1A, 0x07) }),

        // Texto não tem assinatura: recusa conteúdo binário, exceto o texto em UTF-16, identificado pelos primeiros bytes
        TXT(
            setOf("txt"), "text/plain;charset=UTF-8", false,
            { it.comecaCom(0xFF, 0xFE) || it.comecaCom(0xFE, 0xFF) || 0.toByte() !in it }
        )
    }

    private val pastaMateriais: Path = Paths.get(uploadDir).toAbsolutePath().normalize()
    private val pastaPerfis: Path = pastaMateriais.resolve("perfis")

    init {
        Files.createDirectories(pastaPerfis)
    }

    // Devolve o nome com que o arquivo foi gravado
    fun salvarMaterial(arquivo: MultipartFile): String {
        val formato = validar(arquivo, Formato.entries, LIMITE_MATERIAL_MB, "imagens, PDF, DOC, DOCX, TXT, ZIP ou RAR")
        return gravar(arquivo, formato, pastaMateriais, "")
    }

    fun validarImagemPerfil(arquivo: MultipartFile) {
        validarImagem(arquivo)
    }

    // Devolve o caminho público da imagem
    fun salvarImagemPerfil(arquivo: MultipartFile, prefixo: String): String {
        return PREFIXO_PERFIS + gravar(arquivo, validarImagem(arquivo), pastaPerfis, "${prefixo}_")
    }

    fun removerImagemPerfil(url: String?) {
        val nome = url?.takeIf { it.startsWith(PREFIXO_PERFIS) }?.removePrefix(PREFIXO_PERFIS) ?: return
        try {
            localizar(pastaPerfis, nome)?.let { Files.deleteIfExists(it) }
        } catch (_: Exception) {
            // Ignora falha ao remover arquivo antigo para não bloquear a atualização
        }
    }

    fun abrirMaterial(nome: String): ArquivoSalvo {
        val caminho = localizar(pastaMateriais, nome)?.takeIf { Files.isRegularFile(it) }
            ?: throw NaoEncontradoException("Arquivo não encontrado.")
        val formato = formatoPelaExtensao(nome)

        return ArquivoSalvo(
            conteudo = FileSystemResource(caminho),
            tipo = formato?.let { MediaType.parseMediaType(it.tipo) } ?: MediaType.APPLICATION_OCTET_STREAM,
            abreNoNavegador = formato != null && (formato.imagem || formato == Formato.PDF)
        )
    }

    private fun validarImagem(arquivo: MultipartFile) =
        validar(arquivo, Formato.entries.filter { it.imagem }, LIMITE_PERFIL_MB, "imagens JPG, PNG, WebP ou GIF")

    private fun validar(arquivo: MultipartFile, aceitos: List<Formato>, limiteMb: Long, descricao: String): Formato {
        require(!arquivo.isEmpty) { "O arquivo enviado está vazio." }

        if (arquivo.size > limiteMb * 1024 * 1024) {
            throw ArquivoMuitoGrandeException("O arquivo deve ter no máximo $limiteMb MB.")
        }

        val formato = requireNotNull(formatoPelaExtensao(arquivo.originalFilename)?.takeIf { it in aceitos }) {
            "Formato de arquivo não aceito. Envie $descricao."
        }
        val inicio = arquivo.inputStream.use { it.readNBytes(BYTES_CONFERIDOS) }
        require(formato.confere(inicio)) { "O conteúdo do arquivo não corresponde à extensão do nome." }

        return formato
    }

    // O nome e a extensão gravados são definidos pelo servidor, nunca pelo navegador
    private fun gravar(arquivo: MultipartFile, formato: Formato, pasta: Path, prefixo: String): String {
        val nome = "$prefixo${UUID.randomUUID()}.${formato.extensoes.first()}"
        arquivo.inputStream.use { Files.copy(it, pasta.resolve(nome)) }
        return nome
    }

    private fun formatoPelaExtensao(nome: String?): Formato? {
        val extensao = nome?.substringAfterLast('.', "")?.lowercase() ?: return null
        return Formato.entries.find { extensao in it.extensoes }
    }

    // Só devolve arquivos que estão diretamente na pasta, o que impede sair dela com ".."
    private fun localizar(pasta: Path, nome: String): Path? = try {
        pasta.resolve(nome).normalize().takeIf { it.parent == pasta }
    } catch (_: InvalidPathException) {
        null
    }

    private companion object {
        const val PREFIXO_PERFIS = "/uploads/perfis/"
        const val LIMITE_PERFIL_MB = 5L
        const val LIMITE_MATERIAL_MB = 20L
        const val BYTES_CONFERIDOS = 8192
    }
}

private fun ByteArray.comecaCom(vararg bytes: Int) =
    size >= bytes.size && bytes.indices.all { this[it] == bytes[it].toByte() }

private fun ByteArray.contemEm(posicao: Int, texto: String) =
    size >= posicao + texto.length && texto.indices.all { this[posicao + it] == texto[it].code.toByte() }
