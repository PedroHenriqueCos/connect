package br.uerj.connect

import br.uerj.connect.model.Categoria
import br.uerj.connect.model.Comentario
import br.uerj.connect.model.MaterialDisciplina
import br.uerj.connect.model.Papel
import br.uerj.connect.model.Topico
import br.uerj.connect.model.Usuario
import br.uerj.connect.repository.AvisoRepository
import br.uerj.connect.repository.CardapioRuRepository
import br.uerj.connect.repository.CategoriaRepository
import br.uerj.connect.repository.ComentarioRepository
import br.uerj.connect.repository.MaterialDisciplinaRepository
import br.uerj.connect.repository.TopicoCurtidaRepository
import br.uerj.connect.repository.TopicoRepository
import br.uerj.connect.repository.TopicoSalvoRepository
import br.uerj.connect.repository.UsuarioRepository
import br.uerj.connect.config.TokenConfig
import br.uerj.connect.service.SendGridEmailService
import br.uerj.connect.service.TokenService
import org.hamcrest.Matchers.containsString
import org.hamcrest.Matchers.not
import org.hamcrest.Matchers.nullValue
import org.junit.jupiter.api.AfterEach
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Primary
import org.springframework.http.HttpMethod
import org.springframework.http.MediaType
import org.springframework.mock.web.MockMultipartFile
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.content
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.header
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping
import tools.jackson.databind.ObjectMapper
import tools.jackson.databind.json.JsonMapper
import java.time.Clock
import java.time.Duration
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

// Sobe a aplicação completa, com o filtro de segurança, em um banco H2 em memória e sem enviar e-mails reais.
@SpringBootTest(
    properties = [
        "spring.datasource.url=jdbc:h2:mem:seguranca;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.sql.init.mode=never",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.jpa.show-sql=false",
        "app.upload.dir=build/tmp/uploads-teste",
        "app.jwt.segredo=chave-usada-somente-nos-testes-0123456789",
        "app.cors.origens=http://localhost:5173",
        "sendgrid.api.key=x",
        "sendgrid.from.email=x@exemplo.com"
    ]
)
@AutoConfigureMockMvc
class SegurancaApiTest @Autowired constructor(
    private val mvc: MockMvc,
    private val rotas: RequestMappingHandlerMapping,
    private val json: ObjectMapper,
    private val tokens: TokenService,
    private val emails: EmailSimulado,
    private val usuarios: UsuarioRepository,
    private val topicos: TopicoRepository,
    private val comentarios: ComentarioRepository,
    private val categorias: CategoriaRepository,
    private val materiais: MaterialDisciplinaRepository,
    private val avisos: AvisoRepository,
    private val cardapio: CardapioRuRepository,
    private val curtidas: TopicoCurtidaRepository,
    private val salvos: TopicoSalvoRepository
) {

    class EmailSimulado : SendGridEmailService(JsonMapper.builder().build(), "x", "x", "http://localhost") {
        val codigos = mutableMapOf<String, String>()
        override fun enviarCodigoVerificacao(destinatarioEmail: String, nomeAluno: String, codigoOtp: String) {
            codigos[destinatarioEmail] = codigoOtp
        }
    }

    @TestConfiguration
    class Configuracao {
        @Bean
        @Primary
        fun emailSimulado() = EmailSimulado()
    }

    private lateinit var ana: Usuario
    private lateinit var bruno: Usuario
    private lateinit var moderador: Usuario
    private lateinit var categoria: Categoria
    private lateinit var topico: Topico
    private lateinit var comentario: Comentario
    private lateinit var material: MaterialDisciplina

    @BeforeEach
    fun preparar() {
        ana = criarUsuario("Ana", "001")
        bruno = criarUsuario("Bruno", "002")
        moderador = criarUsuario("Marta", "003", Papel.MODERADOR)
        categoria = categorias.save(Categoria(nome = "Geral", descricao = "Geral"))
        topico = topicos.save(Topico(titulo = "Tópico da Ana", conteudo = "Texto", autor = ana, categoria = categoria))
        comentario = comentarios.save(Comentario(conteudo = "Da Ana", topico = topico, usuario = ana))
        material = materiais.save(
            MaterialDisciplina(titulo = "Resumo", url = "https://uerj.br", codigoDisciplina = "D1", autor = ana)
        )
    }

    @AfterEach
    fun limpar() {
        curtidas.deleteAll()
        salvos.deleteAll()
        comentarios.deleteAll()
        materiais.deleteAll()
        topicos.deleteAll()
        avisos.deleteAll(avisos.findAll().filter { it.autor != null })
        cardapio.saveAll(cardapio.findAll().map { it.copy(moderador = null) })
        categorias.deleteAll()
        usuarios.deleteAll()
    }

    @Test
    fun `toda rota da api exige login exceto cadastro e login`() {
        val publicas = setOf(
            "POST /api/auth/solicitar-codigo", "POST /api/auth/confirmar-cadastro", "POST /api/auth/login"
        )
        val todas = rotas.handlerMethods.filterValues { it.beanType.name.startsWith("br.uerj.connect") }.keys
            .flatMap { rota ->
                rota.methodsCondition.methods.flatMap { m -> rota.patternValues.map { "${m.name} $it" } }
            }.toSet()

        assertTrue(todas.containsAll(publicas))
        assertTrue(todas.size >= 30, "Rotas encontradas: ${todas.size}")
        assertFalse("POST /api/auth/cadastrar" in todas)

        for (rota in todas - publicas) {
            val (metodo, caminho) = rota.split(" ")
            chamar(metodo, caminho.replace(Regex("\\{[^/]+}"), "1"), null)
                .andExpect(status().isUnauthorized)
                .andExpect(jsonPath("$.message").value("Faça login para continuar."))
        }
        // As públicas chegam ao controller, que reclama só do corpo vazio
        for (rota in publicas) chamar("POST", rota.substringAfter(" "), null, "{}").andExpect(status().isBadRequest)

        chamar("GET", "/uploads/qualquer.pdf", null).andExpect(status().isUnauthorized)
        chamar("GET", "/uploads/perfis/nada.png", null).andExpect(status().isNotFound)
    }

    @Test
    fun `aluno recebe 403 em cada acao de moderador`() {
        val aviso = """{"titulo":"A","conteudo":"B"}"""
        val cat = """{"nome":"Nova","descricao":"B","cor":"#112233"}"""
        val refeicao = """{"mealType":"lunch","mainDish":"P","veganOption":"V","garnish":"G","sideDishes":"A","salad":"S","dessert":"D"}"""
        val idAviso = avisos.findAll().first().id
        val idDia = cardapio.findAll().first().id

        // O solicitanteId antigo, com o ID de um moderador, não tem mais efeito
        val truque = "?solicitanteId=${moderador.id}&usuarioId=${moderador.id}"
        val acoes = listOf(
            Triple("POST", "/api/avisos", aviso),
            Triple("PUT", "/api/avisos/$idAviso", aviso),
            Triple("DELETE", "/api/avisos/$idAviso", null),
            Triple("POST", "/api/categorias", cat),
            Triple("PUT", "/api/categorias/${categoria.id}", cat),
            Triple("DELETE", "/api/categorias/${categoria.id}", null),
            Triple("PUT", "/api/ru/$idDia/refeicao", refeicao),
            Triple("GET", "/api/usuarios", null),
            Triple("PATCH", "/api/usuarios/${bruno.id}/promover", null),
            Triple("PATCH", "/api/usuarios/${moderador.id}/revogar-moderador", null)
        )
        for ((metodo, caminho, corpo) in acoes) {
            chamar(metodo, caminho + truque, bruno, corpo)
                .andExpect(status().isForbidden)
                .andExpect(jsonPath("$.message").value(containsString("Apenas moderadores")))
        }
        assertEquals(Papel.ALUNO, usuarios.findById(bruno.id).get().role)
        assertEquals(Papel.MODERADOR, usuarios.findById(moderador.id).get().role)

        // As mesmas ações funcionam para o moderador
        chamar("GET", "/api/usuarios", moderador).andExpect(status().isOk)
        chamar("POST", "/api/avisos", moderador, aviso).andExpect(status().isOk)
            .andExpect(jsonPath("$.autorNome").value("Marta"))
        chamar("POST", "/api/categorias", moderador, cat).andExpect(status().isCreated)
        chamar("PUT", "/api/ru/$idDia/refeicao", moderador, refeicao).andExpect(status().isOk)
    }

    @Test
    fun `ninguem altera dados de outra pessoa trocando o id`() {
        val perfil = """{"nome":"Invadido","curso":"X"}"""
        val edicao = """{"titulo":"Invadido","conteudo":"X","categoriaId":${categoria.id}}"""
        val truque = "?solicitanteId=${ana.id}&usuarioId=${ana.id}"

        // Nem mesmo o moderador altera o perfil ou o texto de outra pessoa
        for (outro in listOf(bruno, moderador)) {
            chamar("PUT", "/api/usuarios/${ana.id}$truque", outro, perfil).andExpect(status().isForbidden)
            mvc.perform(
                multipart("/api/usuarios/${ana.id}/imagens").file(MockMultipartFile("foto", "a.png", "image/png", PNG))
                    .header("Authorization", "Bearer ${token(outro)}")
            ).andExpect(status().isForbidden)
            chamar("PUT", "/api/topicos/${topico.id}$truque", outro, edicao).andExpect(status().isForbidden)
        }
        chamar("DELETE", "/api/topicos/${topico.id}$truque", bruno).andExpect(status().isForbidden)
        chamar("DELETE", "/api/topicos/${topico.id}/comentarios/${comentario.id}$truque", bruno)
            .andExpect(status().isForbidden)
        chamar("DELETE", "/api/materiais/${material.id}$truque", bruno).andExpect(status().isForbidden)

        assertEquals("Ana", usuarios.findById(ana.id).get().nome)
        assertEquals("Tópico da Ana", topicos.findById(topico.id).get().titulo)
        assertEquals(listOf(1L, 1L, 1L), listOf(topicos.count(), comentarios.count(), materiais.count()))
    }

    @Test
    fun `conteudo criado pertence ao usuario do token`() {
        val truque = """"usuarioId":${ana.id},"autorId":${ana.id},"nomeAutor":"Ana""""
        chamar("POST", "/api/topicos", bruno, """{"titulo":"Do Bruno","conteudo":"X","categoriaId":${categoria.id},$truque}""")
            .andExpect(status().isCreated).andExpect(jsonPath("$.autorId").value(bruno.id))
        chamar("POST", "/api/topicos/${topico.id}/comentarios", bruno, """{"conteudo":"Oi",$truque}""")
            .andExpect(status().isCreated).andExpect(jsonPath("$.autorId").value(bruno.id))
        chamar("POST", "/api/materiais", bruno, """{"titulo":"M","descricao":"D","url":"https://a.b","codigoDisciplina":"D1",$truque}""")
            .andExpect(status().isCreated).andExpect(jsonPath("$.autorId").value(bruno.id))
        chamar("POST", "/api/materiais", bruno, """{"titulo":"M","descricao":"D","url":"javascript:alert(1)","codigoDisciplina":"D1"}""")
            .andExpect(status().isBadRequest)

        chamar("POST", "/api/topicos/${topico.id}/curtir?usuarioId=${ana.id}", bruno).andExpect(status().isOk)
        chamar("POST", "/api/topicos/${topico.id}/salvar?usuarioId=${ana.id}", bruno).andExpect(status().isOk)
        chamar("GET", "/api/topicos/salvos?usuarioId=${bruno.id}", ana).andExpect(jsonPath("$.length()").value(0))
        chamar("GET", "/api/topicos/salvos", bruno).andExpect(jsonPath("$.length()").value(1))
    }

    @Test
    fun `publicacao na disciplina exige descricao e aceita ficar sem link`() {
        fun publicar(campos: String) =
            chamar("POST", "/api/materiais", bruno, """{"titulo":"Como é a prova","codigoDisciplina":"D2"$campos}""")

        for (semLink in listOf("", ""","url":null""", ""","url":"  """")) {
            publicar(""","descricao":" Estude as listas. ","tipo":"IMAGEM"$semLink""").andExpect(status().isCreated)
                .andExpect(jsonPath("$.descricao").value("Estude as listas."))
                .andExpect(jsonPath("$.url").value(nullValue()))
                .andExpect(jsonPath("$.tipo").value("LINK"))
        }
        publicar(""","descricao":"Resumo","url":"https://uerj.br"""").andExpect(status().isCreated)
            .andExpect(jsonPath("$.url").value("https://uerj.br"))

        for (semDescricao in listOf("", ""","descricao":null""", ""","descricao":"  """")) {
            publicar(""","url":"https://uerj.br"$semDescricao""").andExpect(status().isBadRequest)
                .andExpect(jsonPath("$.message").value("Informe a descrição."))
        }
        chamar("GET", "/api/materiais?disciplina=D2", ana).andExpect(jsonPath("$.length()").value(4))
    }

    @Test
    fun `autor e moderador excluem e cada um edita o proprio perfil`() {
        val doBruno = comentarios.save(Comentario(conteudo = "Do Bruno", topico = topico, usuario = bruno))
        val outro = topicos.save(Topico(titulo = "Outro", conteudo = "X", autor = ana, categoria = categoria))

        chamar("DELETE", "/api/topicos/${outro.id}/comentarios/${doBruno.id}", bruno).andExpect(status().isNotFound)
        chamar("DELETE", "/api/topicos/${topico.id}/comentarios/${doBruno.id}", bruno).andExpect(status().isNoContent)
        chamar("DELETE", "/api/topicos/${topico.id}/comentarios/${comentario.id}", moderador)
            .andExpect(status().isNoContent)
        chamar("DELETE", "/api/materiais/${material.id}", moderador).andExpect(status().isNoContent)
        chamar("DELETE", "/api/topicos/${outro.id}", ana).andExpect(status().isNoContent)
        chamar("DELETE", "/api/topicos/${topico.id}", moderador).andExpect(status().isNoContent)
        chamar("PUT", "/api/usuarios/${ana.id}", ana, """{"nome":"Ana Lima","curso":"Letras"}""")
            .andExpect(status().isOk).andExpect(jsonPath("$.nome").value("Ana Lima"))
        chamar("GET", "/api/usuarios/eu", ana).andExpect(jsonPath("$.nome").value("Ana Lima"))
            .andExpect(content().string(not(containsString("senha"))))
    }

    @Test
    fun `perda da moderacao e remocao da conta valem com o mesmo token`() {
        val token = token(moderador)
        fun listar() = chamarComToken("GET", "/api/usuarios", token)
        listar().andExpect(status().isOk)

        usuarios.save(moderador.copy(role = Papel.ALUNO))
        listar().andExpect(status().isForbidden)
        chamarComToken("GET", "/api/usuarios/eu", token).andExpect(jsonPath("$.role").value(Papel.ALUNO))

        // O papel ADMIN não existe mais e não dá acesso
        usuarios.save(moderador.copy(role = "ADMIN"))
        listar().andExpect(status().isForbidden)

        usuarios.deleteById(moderador.id)
        listar().andExpect(status().isUnauthorized)
    }

    @Test
    fun `token vencido adulterado ou de outra chave e recusado`() {
        val valido = token(ana)
        chamarComToken("GET", "/api/usuarios/eu", valido).andExpect(status().isOk)

        val passado = Clock.offset(Clock.systemUTC(), Duration.ofMinutes(-61))
        val config = TokenConfig("chave-usada-somente-nos-testes-0123456789")
        val vencido = TokenService(config.jwtEncoder(), passado, 60).gerar(ana.id).valor
        val outraChave = TokenService(TokenConfig("x".repeat(32)).jwtEncoder(), Clock.systemUTC(), 60).gerar(ana.id).valor
        val partes = valido.split(".")
        val corpoTrocado = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(
            """{"iss":"connect-uerj","sub":"${moderador.id}","exp":9999999999}""".toByteArray()
        )
        val semAssinatura = "eyJhbGciOiJub25lIn0.$corpoTrocado."

        for (t in listOf(vencido, outraChave, "${partes[0]}.$corpoTrocado.${partes[2]}", semAssinatura, "abc")) {
            chamarComToken("GET", "/api/usuarios/eu", t).andExpect(status().isUnauthorized)
                .andExpect(jsonPath("$.message").value("Sua sessão expirou. Entre novamente."))
        }
        assertThrows<IllegalStateException> { TokenConfig("curta") }
    }

    @Test
    fun `cadastro e login devolvem um token que funciona`() {
        val dados = """{"nome":"Novo","email":"novo@uerj.br","matricula":"900","senha":"segredo","curso":"TI"}"""
        chamar("POST", "/api/auth/solicitar-codigo", null, dados).andExpect(status().isOk)
        chamar("POST", "/api/auth/solicitar-codigo", null, dados).andExpect(status().isTooManyRequests)
        val codigo = emails.codigos.getValue("novo@uerj.br")
        chamar("POST", "/api/auth/confirmar-cadastro", null, """{"email":"novo@uerj.br","codigo":"$codigo"}""")
            .andExpect(status().isCreated).andExpect(jsonPath("$.usuario.role").value(Papel.ALUNO))
        chamar("POST", "/api/auth/solicitar-codigo", null, dados).andExpect(status().isConflict)

        chamar("POST", "/api/auth/login", null, """{"email":"novo@uerj.br","senha":"errada"}""")
            .andExpect(status().isUnauthorized)
            .andExpect(jsonPath("$.message").value("Credenciais inválidas: e-mail ou senha incorretos."))
        val resposta = chamar("POST", "/api/auth/login", null, """{"email":"novo@uerj.br","senha":"segredo"}""")
            .andExpect(status().isOk).andReturn().response.contentAsString
        chamarComToken("GET", "/api/usuarios/eu", json.readTree(resposta)["token"].asString())
            .andExpect(status().isOk).andExpect(jsonPath("$.email").value("novo@uerj.br"))
    }

    @Test
    fun `arquivos sao conferidos e materiais so abrem com login`() {
        fun enviar(nome: String, conteudo: ByteArray) = mvc.perform(
            multipart("/api/uploads").file(MockMultipartFile("file", nome, "image/png", conteudo))
                .header("Authorization", "Bearer ${token(ana)}")
        )
        enviar("a.png", "<html>".toByteArray()).andExpect(status().isBadRequest)
        enviar("a.html", "<html>".toByteArray()).andExpect(status().isBadRequest)
            .andExpect(jsonPath("$.message").value(containsString("Formato de arquivo não aceito")))
        enviar("a.png", PNG + ByteArray(20 * 1024 * 1024)).andExpect(status().isContentTooLarge)

        val url = json.readTree(enviar("a.png", PNG).andExpect(status().isOk).andReturn().response.contentAsString)["url"]
            .asString()
        val caminho = url.removePrefix("http://localhost")
        chamar("GET", caminho, null).andExpect(status().isUnauthorized)
        chamar("GET", caminho, bruno).andExpect(status().isOk).andExpect(content().bytes(PNG))
            .andExpect(content().contentType(MediaType.IMAGE_PNG))
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))

        // A imagem de perfil é pública, para aparecer nas telas
        fun trocarFoto() = mvc.perform(
            multipart("/api/usuarios/${ana.id}/imagens").file(MockMultipartFile("foto", "a.png", "image/png", PNG))
                .header("Authorization", "Bearer ${token(ana)}")
        ).andExpect(status().isOk).andReturn().response.contentAsString.let { json.readTree(it)["fotoUrl"].asString() }

        val primeira = trocarFoto()
        chamar("GET", primeira, null).andExpect(status().isOk)

        // A troca publica a foto nova e apaga a antiga
        chamar("GET", trocarFoto(), null).andExpect(status().isOk)
        chamar("GET", primeira, null).andExpect(status().isNotFound)
    }

    @Test
    fun `erros tem o codigo certo e mensagem em portugues`() {
        fun conferir(acao: ResultActions, codigo: Int, mensagem: String) =
            acao.andExpect(status().`is`(codigo)).andExpect(jsonPath("$.message").value(mensagem))

        val edicao = """{"titulo":"Título","conteudo":"X","categoriaId":${categoria.id}}"""
        conferir(chamar("PUT", "/api/topicos/999999", ana, edicao), 404, "Tópico não encontrado.")
        conferir(chamar("DELETE", "/api/avisos/999999", moderador), 404, "Aviso não encontrado.")
        conferir(chamar("DELETE", "/api/materiais/999999", ana), 404, "Material não encontrado.")
        conferir(chamar("PATCH", "/api/usuarios/999999/promover", moderador), 404, "Usuário não encontrado.")
        conferir(chamar("GET", "/api/uploads/files/nada.pdf", ana), 404, "Arquivo não encontrado.")
        conferir(chamar("GET", "/api/nao-existe", ana), 404, "Endereço não encontrado.")
        conferir(chamar("PATCH", "/api/topicos", ana), 405, "Esta ação não está disponível neste endereço.")
        conferir(chamar("DELETE", "/api/topicos/abc", ana), 400, "Dados inválidos na requisição.")
        conferir(chamar("POST", "/api/topicos", ana, "{quebrado"), 400, "Dados inválidos na requisição.")
        conferir(chamar("GET", "/api/materiais", ana), 400, "Dados inválidos na requisição.")
        conferir(chamar("POST", "/api/auth/login", null, """{"email":"x","senha":"y"}"""), 400, "Informe um e-mail válido.")
    }

    @Test
    fun `navegador so aceita a origem do front-end`() {
        fun consultar(origem: String) = mvc.perform(
            options("/api/topicos").header("Origin", origem)
                .header("Access-Control-Request-Method", "PUT")
                .header("Access-Control-Request-Headers", "authorization,content-type")
        )
        consultar("http://localhost:5173").andExpect(status().isOk)
            .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
        consultar("http://site-estranho.com").andExpect(status().isForbidden)
            .andExpect(header().doesNotExist("Access-Control-Allow-Origin"))

        // O erro 401 também leva o cabeçalho, para a tela conseguir ler a resposta
        mvc.perform(get("/api/topicos").header("Origin", "http://localhost:5173")).andExpect(status().isUnauthorized)
            .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
    }

    private fun token(usuario: Usuario) = tokens.gerar(usuario.id).valor

    private fun chamar(metodo: String, caminho: String, usuario: Usuario?, corpo: String? = null) =
        chamarComToken(metodo, caminho, usuario?.let { token(it) }, corpo)

    private fun chamarComToken(metodo: String, caminho: String, token: String?, corpo: String? = null): ResultActions {
        val pedido = request(HttpMethod.valueOf(metodo), caminho)
        if (token != null) pedido.header("Authorization", "Bearer $token")
        if (corpo != null) pedido.contentType(MediaType.APPLICATION_JSON).content(corpo)
        return mvc.perform(pedido)
    }

    private fun criarUsuario(nome: String, matricula: String, papel: String = Papel.ALUNO) = usuarios.save(
        Usuario(
            nome = nome,
            email = "$matricula@exemplo.com",
            matricula = matricula,
            senhaHash = "hash",
            curso = "Computação",
            role = papel
        )
    )

    private companion object {
        val PNG = byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2)
    }
}
