export const BACKEND_BASE_URL = 'http://localhost:8080';
export const API_BASE_URL = `${BACKEND_BASE_URL}/api`;

export const TOKEN_KEY = '@connect_uerj:token';

// Disparado quando a API recusa o token; o AuthContext encerra a sessão e volta ao login
export const SESSAO_EXPIRADA_EVENT = 'connect_uerj:sessao-expirada';

export function obterToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

// Faz uma chamada à API com o token do usuário logado
export async function apiFetch(caminho: string, opcoes: RequestInit = {}): Promise<Response> {
  const token = obterToken();
  const headers = new Headers(opcoes.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE_URL}${caminho}`, { ...opcoes, headers });

  // Ignora a resposta de uma sessão que já foi encerrada ou trocada
  if (response.status === 401 && token === obterToken()) {
    window.dispatchEvent(new Event(SESSAO_EXPIRADA_EVENT));
  }
  return response;
}
