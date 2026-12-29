package br.uerj.connect.service

// Aceita somente endereços http e https; outros protocolos (como javascript:) são recusados
object ValidadorDeLink {

    private val LINK_VALIDO = Regex("^https?://[^\\s/?#]+\\S*$", RegexOption.IGNORE_CASE)

    fun validar(link: String): String {
        val limpo = link.trim()
        require(LINK_VALIDO.matches(limpo)) { "Informe um link válido, começando com http:// ou https://." }
        return limpo
    }
}
