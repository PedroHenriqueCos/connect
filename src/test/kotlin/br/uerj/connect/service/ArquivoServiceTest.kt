package br.uerj.connect.service

import br.uerj.connect.exception.ArquivoMuitoGrandeException
import br.uerj.connect.exception.NaoEncontradoException
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.junit.jupiter.api.io.TempDir
import org.springframework.mock.web.MockMultipartFile
import java.nio.file.Files
import java.nio.file.Path
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class ArquivoServiceTest {

    @TempDir
    lateinit var pasta: Path

    private val service by lazy { ArquivoService(pasta.resolve("uploads").toString()) }
    private val png = byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2)
    private val jpg = byteArrayOf(0xFF.toByte(), 0xD8.toByte(), 0xFF.toByte(), 1)
    private val zip = byteArrayOf(0x50, 0x4B, 3, 4, 0)

    @Test
    fun `formatos aceitos sao gravados com nome do servidor`() {
        val doc = byteArrayOf(0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1)
        val rar = "Rar!".toByteArray() + byteArrayOf(0x1A, 7, 0)
        val casos = listOf(
            "a.png" to png, "a.JPEG" to jpg, "a.gif" to "GIF89a...".toByteArray(),
            "a.webp" to "RIFF1234WEBPVP8".toByteArray(), "a.pdf" to "%PDF-1.7".toByteArray(), "a.doc" to doc,
            "a.docx" to zip, "a.zip" to zip, "a.rar" to rar, "../../a.txt" to "olá".toByteArray()
        )
        for ((nome, conteudo) in casos) {
            val salvo = service.salvarMaterial(arquivo(nome, conteudo))
            assertTrue(Regex("[0-9a-f-]{36}\\.[a-z]+").matches(salvo), salvo)
            assertTrue(service.abrirMaterial(salvo).conteudo.contentAsByteArray.contentEquals(conteudo))
        }
    }

    @Test
    fun `extensao proibida ou conteudo falso e recusado`() {
        val html = "<script>alert(1)</script>".toByteArray()
        val recusados = listOf(
            "a.html" to html, "a.svg" to html, "a.exe" to html, "semextensao" to html, "a.png" to html,
            "a.pdf" to html, "a.docx" to html, "a.png" to jpg, "a.txt" to byteArrayOf(1, 0, 2), "a.pdf" to byteArrayOf()
        )
        for ((nome, conteudo) in recusados) {
            assertThrows<IllegalArgumentException>(nome) { service.salvarMaterial(arquivo(nome, conteudo)) }
        }
        assertThrows<IllegalArgumentException> {
            service.salvarImagemPerfil(arquivo("a.pdf", "%PDF-1.7".toByteArray()), "avatar_1")
        }
    }

    @Test
    fun `tamanho maximo depende do tipo de envio`() {
        val grande = png + ByteArray(5 * 1024 * 1024)
        assertThrows<ArquivoMuitoGrandeException> { service.salvarImagemPerfil(arquivo("a.png", grande), "avatar_1") }
        service.salvarMaterial(arquivo("a.png", grande))
        assertThrows<ArquivoMuitoGrandeException> {
            service.salvarMaterial(arquivo("a.png", png + ByteArray(20 * 1024 * 1024)))
        }
    }

    @Test
    fun `leitura nao sai da pasta e arquivo antigo desconhecido e apenas baixado`() {
        val fora = Files.writeString(pasta.resolve("segredo.txt"), "x")
        val perfil = service.salvarImagemPerfil(arquivo("a.png", png), "avatar_1")
        for (nome in listOf("../segredo.txt", "..\\segredo.txt", fora.toString(), "perfis", ".", "nada.pdf", "a\u0000.png")) {
            assertThrows<NaoEncontradoException>(nome) { service.abrirMaterial(nome) }
        }

        Files.writeString(pasta.resolve("uploads/antigo.html"), "<b>oi</b>")
        val antigo = service.abrirMaterial("antigo.html")
        assertEquals("application/octet-stream", antigo.tipo.toString())
        assertFalse(antigo.abreNoNavegador)

        service.removerImagemPerfil("/uploads/perfis/../../segredo.txt")
        assertTrue(Files.exists(fora))
        service.removerImagemPerfil(perfil)
        assertFalse(Files.exists(pasta.resolve(perfil.removePrefix("/"))))
    }

    private fun arquivo(nome: String, conteudo: ByteArray) = MockMultipartFile("file", nome, "image/png", conteudo)

    private fun byteArrayOf(vararg bytes: Int) = ByteArray(bytes.size) { bytes[it].toByte() }
}
