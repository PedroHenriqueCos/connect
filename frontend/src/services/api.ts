const API_BASE_URL = 'http://localhost:8080/api';
export const BACKEND_BASE_URL = 'http://localhost:8080';

export function getImagemUrl(caminho?: string | null): string | undefined {
  if (!caminho) return undefined;
  if (caminho.startsWith('http://') || caminho.startsWith('https://') || caminho.startsWith('data:')) {
    return caminho;
  }
  return `${BACKEND_BASE_URL}${caminho}`;
}

export interface TopicoResponse {
  id: number;
  titulo: string;
  conteudo: string;
  dataCriacao: string;
  votos: number;
  nomeAutor: string;
  nomeCategoria: string;
  categoriaId: number;
  corCategoria: string;
  autorId: number;
  cursoAutor: string;
  link: string | null;
  totalComentarios: number;
  curtido: boolean;
  salvo: boolean;
}

export interface AtualizarTopicoPayload {
  titulo: string;
  conteudo: string;
  categoriaId: number;
  link: string | null;
}

export interface CriarTopicoPayload extends AtualizarTopicoPayload {
  usuarioId: number;
}

export interface ComentarioResponse {
  id: number;
  conteudo: string;
  dataCriacao: string;
  topicoId: number;
  autorId: number;
  autorNome: string;
  autorCurso: string;
}

export interface CriarComentarioPayload {
  conteudo: string;
  usuarioId: number;
}

export interface AtualizarPerfilPayload {
  nome: string;
  curso: string;
  campus?: string;
  bio?: string;
}

export interface RefeicaoData {
  mainDish: string;
  veganOption: string;
  garnish: string;
  sideDishes: string;
  salad: string;
  dessert: string;
}

export interface DayMenuData {
  id: number;
  day: string;
  order: number;
  lunch: RefeicaoData;
  dinner: RefeicaoData;
  lastUpdatedBy: string;
  lastUpdatedAt: string | null;
  confirmations: number;
  queueStatus: 'Rápida (< 5 min)' | 'Moderada (~15 min)' | 'Longa (> 25 min)' | string;
}

export interface AtualizarRefeicaoPayload extends RefeicaoData {
  mealType: 'lunch' | 'dinner';
}

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  matricula: string;
  curso: string;
  campus?: string;
  bio?: string;
  fotoUrl?: string;
  bannerUrl?: string;
  role?: string;
}

export interface CadastroData {
  nome: string;
  email: string;
  matricula: string;
  senha: string;
  curso: string;
}

export interface LoginData {
  email: string;
  senha: string;
}

export interface AvisoResponse {
  id: number;
  titulo: string;
  conteudo: string;
  categoria: string;
  autorNome: string;
  autorId: number | null;
  destaque: boolean;
  dataCriacao: string;
  dataAtualizacao?: string | null;
}

export interface AvisoPayload {
  titulo: string;
  conteudo: string;
  categoria: string;
  destaque: boolean;
}

export interface Categoria {
  id: number;
  nome: string;
  descricao: string;
  cor: string;
}

export type CategoriaPayload = Omit<Categoria, 'id'>;

// Mensagem a exibir na tela quando uma chamada falha
export function mensagemDeErro(err: unknown): string {
  // O navegador lança TypeError quando não consegue falar com o servidor
  return err instanceof Error && !(err instanceof TypeError)
    ? err.message
    : 'Não foi possível conectar ao servidor. Tente novamente.';
}

// Helper para extrair apenas o campo "message" do JSON de erro do Spring Boot
async function extrairMensagemErro(response: Response, fallback: string): Promise<string> {
  const texto = await response.text();
  if (!texto) return fallback;

  try {
    const json = JSON.parse(texto);
    return json.message || fallback;
  } catch {
    return texto;
  }
}

export const api = {
  // Listar as categorias do fórum
  async getCategorias(): Promise<Categoria[]> {
    const response = await fetch(`${API_BASE_URL}/categorias`);
    if (!response.ok) {
      throw new Error(`Erro ao buscar categorias: ${response.statusText}`);
    }
    return response.json();
  },

  // Criar uma categoria ou, quando o ID é informado, editar a existente (apenas moderadores)
  async salvarCategoria(id: number | null, solicitanteId: number, payload: CategoriaPayload): Promise<Categoria> {
    const caminho = id === null ? '/categorias' : `/categorias/${id}`;
    const response = await fetch(`${API_BASE_URL}${caminho}?solicitanteId=${solicitanteId}`, {
      method: id === null ? 'POST' : 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const mensagem = await extrairMensagemErro(response, 'Não foi possível salvar a categoria.');
      throw new Error(mensagem);
    }
    return response.json();
  },

  // Excluir uma categoria sem tópicos (apenas moderadores)
  async excluirCategoria(id: number, solicitanteId: number): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/categorias/${id}?solicitanteId=${solicitanteId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const mensagem = await extrairMensagemErro(response, 'Não foi possível excluir a categoria.');
      throw new Error(mensagem);
    }
  },

  // Listar todos os tópicos
  async getTopicos(usuarioId: number): Promise<TopicoResponse[]> {
    const response = await fetch(`${API_BASE_URL}/topicos?usuarioId=${usuarioId}`);
    if (!response.ok) {
      throw new Error(`Erro ao buscar tópicos: ${response.statusText}`);
    }
    return response.json();
  },

  // Criar um novo tópico
  async criarTopico(payload: CriarTopicoPayload): Promise<TopicoResponse> {
    const response = await fetch(`${API_BASE_URL}/topicos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const mensagem = await extrairMensagemErro(response, 'Não foi possível publicar o tópico.');
      throw new Error(mensagem);
    }
    return response.json();
  },

  // Editar um tópico (somente o autor)
  async atualizarTopico(id: number, solicitanteId: number, payload: AtualizarTopicoPayload): Promise<TopicoResponse> {
    const response = await fetch(`${API_BASE_URL}/topicos/${id}?solicitanteId=${solicitanteId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const mensagem = await extrairMensagemErro(response, 'Não foi possível salvar as alterações.');
      throw new Error(mensagem);
    }
    return response.json();
  },

  // Curtir ou descurtir um tópico
  async alternarCurtida(id: number, usuarioId: number): Promise<TopicoResponse> {
    const response = await fetch(`${API_BASE_URL}/topicos/${id}/curtir?usuarioId=${usuarioId}`, {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error(`Erro ao curtir tópico: ${response.statusText}`);
    }

    return response.json();
  },

  // Salvar um tópico ou removê-lo dos salvos
  async alternarSalvamento(id: number, usuarioId: number): Promise<TopicoResponse> {
    const response = await fetch(`${API_BASE_URL}/topicos/${id}/salvar?usuarioId=${usuarioId}`, {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error(`Erro ao salvar tópico: ${response.statusText}`);
    }

    return response.json();
  },

  // Listar os tópicos salvos pelo usuário
  async getTopicosSalvos(usuarioId: number): Promise<TopicoResponse[]> {
    const response = await fetch(`${API_BASE_URL}/topicos/salvos?usuarioId=${usuarioId}`);

    if (!response.ok) {
      throw new Error(`Erro ao buscar tópicos salvos: ${response.statusText}`);
    }

    return response.json();
  },

  // Listar comentários de um tópico
  async getComentarios(topicoId: number): Promise<ComentarioResponse[]> {
    const response = await fetch(`${API_BASE_URL}/topicos/${topicoId}/comentarios`);
    if (!response.ok) {
      throw new Error(`Erro ao buscar comentários: ${response.statusText}`);
    }
    return response.json();
  },

  // Enviar novo comentário
  async criarComentario(topicoId: number, payload: CriarComentarioPayload): Promise<ComentarioResponse> {
    const response = await fetch(`${API_BASE_URL}/topicos/${topicoId}/comentarios`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Erro ao enviar comentário: ${response.statusText}`);
    }
    return response.json();
  },

  // Deletar um tópico com validação do usuário solicitante
  async deletarTopico(id: number, solicitanteId: number): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/topicos/${id}?solicitanteId=${solicitanteId}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      const mensagem = await extrairMensagemErro(response, `Erro ao deletar tópico: ${response.statusText}`);
      throw new Error(mensagem);
    }
  },

  // Deletar um comentário
  async deletarComentario(topicoId: number, comentarioId: number): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/topicos/${topicoId}/comentarios/${comentarioId}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      throw new Error(`Erro ao deletar comentário: ${response.statusText}`);
    }
  },

  // Atualizar dados cadastrais do perfil
  async atualizarPerfil(id: number, payload: AtualizarPerfilPayload): Promise<Usuario> {
    const response = await fetch(`${API_BASE_URL}/usuarios/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const mensagem = await extrairMensagemErro(response, 'Erro ao atualizar perfil.');
      throw new Error(mensagem);
    }
    return response.json();
  },

  // Atualizar foto de perfil e/ou banner
  async atualizarImagensPerfil(id: number, foto?: File | null, banner?: File | null): Promise<Usuario> {
    const formData = new FormData();
    if (foto) {
      formData.append('foto', foto);
    }
    if (banner) {
      formData.append('banner', banner);
    }

    const response = await fetch(`${API_BASE_URL}/usuarios/${id}/imagens`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const mensagem = await extrairMensagemErro(response, 'Erro ao enviar imagens do perfil.');
      throw new Error(mensagem);
    }
    return response.json();
  },

  // Promover aluno a Moderador (Requer ID de quem solicita)
  async promoverParaModerador(alvoId: number, solicitanteId: number): Promise<Usuario> {
    const res = await fetch(`${API_BASE_URL}/usuarios/${alvoId}/promover?solicitanteId=${solicitanteId}`, {
      method: 'PATCH',
    });
    if (!res.ok) {
      const mensagem = await extrairMensagemErro(res, 'Falha ao conceder permissão de moderador');
      throw new Error(mensagem);
    }
    return res.json();
  },

  // Listar todos os usuários (Apenas Moderadores)
  async getUsuarios(solicitanteId: number): Promise<Usuario[]> {
    const res = await fetch(`${API_BASE_URL}/usuarios?solicitanteId=${solicitanteId}`);
    if (!res.ok) {
      const mensagem = await extrairMensagemErro(res, 'Falha ao carregar lista de usuários.');
      throw new Error(mensagem);
    }
    return res.json();
  },

  // Remover permissão de Moderador
  async revogarModerador(alvoId: number, solicitanteId: number): Promise<Usuario> {
    const res = await fetch(`${API_BASE_URL}/usuarios/${alvoId}/revogar-moderador?solicitanteId=${solicitanteId}`, {
      method: 'PATCH',
    });
    if (!res.ok) {
      const mensagem = await extrairMensagemErro(res, 'Falha ao remover permissão de moderador.');
      throw new Error(mensagem);
    }
    return res.json();
  },

  // Obter o cardápio da semana (RU)
  async getCardapioSemana(): Promise<DayMenuData[]> {
    const res = await fetch(`${API_BASE_URL}/ru/semana`);
    if (!res.ok) {
      throw new Error('Falha ao carregar o cardápio da semana');
    }
    return res.json();
  },

  // Confirmar veracidade do cardápio de um dia
  async confirmarCardapio(id: number): Promise<DayMenuData> {
    const res = await fetch(`${API_BASE_URL}/ru/${id}/confirmar`, {
      method: 'PATCH',
    });
    if (!res.ok) {
      throw new Error('Falha ao confirmar cardápio');
    }
    return res.json();
  },

  // Atualizar refeição do RU (Moderação)
  async atualizarRefeicao(id: number, solicitanteId: number, payload: AtualizarRefeicaoPayload): Promise<DayMenuData> {
    const res = await fetch(`${API_BASE_URL}/ru/${id}/refeicao?solicitanteId=${solicitanteId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const mensagem = await extrairMensagemErro(res, 'Não foi possível salvar o cardápio.');
      throw new Error(mensagem);
    }
    return res.json();
  },

  // Listar todos os avisos
  async getAvisos(): Promise<AvisoResponse[]> {
    const res = await fetch(`${API_BASE_URL}/avisos`);
    if (!res.ok) {
      throw new Error('Falha ao carregar avisos.');
    }
    return res.json();
  },

  // Criar aviso (Moderador)
  async criarAviso(solicitanteId: number, payload: AvisoPayload): Promise<AvisoResponse> {
    const res = await fetch(`${API_BASE_URL}/avisos?solicitanteId=${solicitanteId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const mensagem = await extrairMensagemErro(res, 'Falha ao criar aviso.');
      throw new Error(mensagem);
    }
    return res.json();
  },

  // Atualizar aviso (Moderador)
  async atualizarAviso(id: number, solicitanteId: number, payload: AvisoPayload): Promise<AvisoResponse> {
    const res = await fetch(`${API_BASE_URL}/avisos/${id}?solicitanteId=${solicitanteId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const mensagem = await extrairMensagemErro(res, 'Falha ao atualizar aviso.');
      throw new Error(mensagem);
    }
    return res.json();
  },

  // Excluir aviso (Moderador)
  async deletarAviso(id: number, solicitanteId: number): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/avisos/${id}?solicitanteId=${solicitanteId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const mensagem = await extrairMensagemErro(res, 'Falha ao excluir aviso.');
      throw new Error(mensagem);
    }
  },
};

// Funções de Autenticação
export async function cadastrarUsuario(dados: CadastroData): Promise<Usuario> {
  const response = await fetch(`${API_BASE_URL}/auth/cadastrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });

  if (!response.ok) {
    const mensagem = await extrairMensagemErro(response, 'Erro ao realizar cadastro.');
    throw new Error(mensagem);
  }

  return response.json();
}

export async function loginUsuario(dados: LoginData): Promise<Usuario> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });

  if (!response.ok) {
    const mensagem = await extrairMensagemErro(response, 'E-mail ou senha incorretos.');
    throw new Error(mensagem);
  }

  return response.json();
}

export interface ConfirmarCadastroData {
  email: string;
  codigo: string;
}

export async function solicitarCodigoCadastro(dados: CadastroData): Promise<{ mensagem: string }> {
  const res = await fetch(`${API_BASE_URL}/auth/solicitar-codigo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });

  if (!res.ok) {
    const mensagem = await extrairMensagemErro(res, 'Não foi possível enviar o código de verificação.');
    throw new Error(mensagem);
  }

  return res.json();
}

export async function confirmarCadastroUsuario(dados: ConfirmarCadastroData): Promise<Usuario> {
  const res = await fetch(`${API_BASE_URL}/auth/confirmar-cadastro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });

  if (!res.ok) {
    const mensagem = await extrairMensagemErro(res, 'Código inválido ou expirado.');
    throw new Error(mensagem);
  }

  return res.json();
}