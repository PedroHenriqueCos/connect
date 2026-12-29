# Connect UERJ 🎓

> **Projeto de Trabalho de Conclusão de Curso (TCC) — UERJ**

O **Connect UERJ** é um ecossistema digital desenvolvido com o objetivo de centralizar informações institucionais, simplificar o acesso a dados acadêmicos e promover a integração e permanência estudantil na **Universidade do Estado do Rio de Janeiro (UERJ)**. 

Inspirado em dinâmicas de plataformas colaborativas e comunidades de discussão (estilo Reddit), o projeto busca resolver a fragmentação de informações na universidade, oferecendo um espaço único, transparente e interativo para a comunidade universitária.

---

## 🎯 Objetivos do Projeto

- **Centralização de Informações:** Agrupar avisos, eventos, dados de disciplinas e orientações acadêmicas em uma única plataforma.
- **Engajamento Estudantil:** Criar um canal colaborativo para troca de experiências, material de estudo e discussões entre discentes e docentes.
- **Facilidade e Acessibilidade:** Proporcionar uma interface simples, intuitiva e acessível para o dia a dia universitário.

---

## ✨ Funcionalidades

- **Fórum:** tópicos por categoria, com link opcional, comentários, curtidas e tópicos salvos.
- **Guia de disciplinas:** relatos, dicas e materiais de cada disciplina, com link, foto ou documento opcional.
- **Mural de avisos:** comunicados dos moderadores, com destaque para os mais importantes.
- **Restaurante Universitário:** cardápio de almoço e jantar por dia da semana.
- **Perfil:** dados do estudante, foto, banner e publicações.
- **Moderação:** gestão de avisos, cardápio, categorias e papéis dos usuários.

O cadastro é confirmado por um código enviado por e-mail.

---

## 🛠️ Tecnologias Utilizadas

### **Back-end**
- **Linguagem:** Kotlin 2.3, em Java 21
- **Framework:** Spring Boot 4.1 (Web MVC, Data JPA, Validation e Security)
- **Banco de dados:** PostgreSQL
- **Segurança:** token JWT e senhas com hash Argon2id
- **E-mail:** SendGrid
- **Documentação da API:** Swagger UI (springdoc-openapi)

### **Front-end**
- **Linguagem:** TypeScript 6
- **Biblioteca de interface:** React 19
- **Estilos:** Tailwind CSS 4, com temas claro e escuro
- **Ferramenta de build:** Vite 8

---

## 📁 Estrutura

```
connect/
├── src/main/kotlin/br/uerj/connect/   Back-end
│   ├── config/        Segurança, token, CORS e Swagger
│   ├── controller/    Rotas da API
│   ├── service/       Regras de negócio
│   ├── repository/    Acesso ao banco
│   ├── model/         Entidades
│   ├── dto/           Dados de entrada e saída
│   └── exception/     Erros e respostas
├── src/test/          Testes automatizados
└── frontend/          Front-end em React
```

---

## 🚀 Como Executar

### Pré-requisitos

- Java 21 (JDK)
- Node.js 22.12 ou superior
- PostgreSQL
- Conta no SendGrid com um remetente verificado, para enviar o código de cadastro

### 1. Banco de dados

```sql
CREATE DATABASE connect_uerj_db;
```

As tabelas são criadas quando o back-end inicia.

### 2. Variáveis de ambiente

Copie o arquivo `.env.example` para `.env`, na raiz do projeto, e preencha:

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DB_URL` | Sim | Endereço do banco |
| `DB_USERNAME` | Sim | Usuário do banco |
| `DB_PASSWORD` | Sim | Senha do banco |
| `JWT_SECRET` | Sim | Chave dos tokens, aleatória e com pelo menos 32 caracteres |
| `SENDGRID_API_KEY` | Sim | Chave da API do SendGrid |
| `SENDGRID_FROM_EMAIL` | Sim | E-mail do remetente verificado |
| `JWT_VALIDADE_MINUTOS` | Não | Duração do login (padrão: 60) |
| `CORS_ORIGENS` | Não | Endereço do front-end (padrão: `http://localhost:5173`) |

Para gerar a `JWT_SECRET` no PowerShell:

```powershell
$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
```

> O arquivo `.env` contém senhas e não deve ser enviado ao Git.

### 3. Back-end

```bash
./gradlew bootRun
```

A API fica em `http://localhost:8080`, e a documentação, em `http://localhost:8080/swagger-ui.html`.

### 4. Front-end

Em outro terminal:

```bash
cd frontend
npm install
npm run dev
```

Acesse `http://localhost:5173`. Em um banco vazio, a primeira conta criada se torna moderadora.

---

## 🧪 Testes

```bash
./gradlew test
```

- O teste `contextLoads` precisa do PostgreSQL e das variáveis de ambiente configurados; os demais usam um banco em memória ou objetos simulados.
- No Windows, os testes podem não iniciar se o caminho do projeto tiver acentos. Nesse caso, use uma pasta sem acentos.

---

## ⏳ Status do Projeto & Próximos Passos

> ⚠️ **Aviso:** Este repositório está em **fase ativa de desenvolvimento e evolução** para o TCC. 

Como se trata de um trabalho acadêmico em andamento, o escopo, a arquitetura, a estrutura de código e as tecnologias aplicadas **estão sujeitos a alterações, melhorias e refatorações contínuas** ao longo do processo de modelagem, prototipagem e implementação.

---

## 📝 Autor

**Pedro Henrique Costa de Andrade**  
Projeto de Conclusão de Curso (TCC) — UERJ
