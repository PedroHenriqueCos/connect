import React, { createContext, useCallback, useContext, useState, useEffect } from 'react';
import {
  api,
  type Sessao,
  type Usuario,
  type LoginData,
  type CadastroData,
  type ConfirmarCadastroData,
  loginUsuario,
  solicitarCodigoCadastro as apiSolicitarCodigo,
  confirmarCadastroUsuario,
} from '../services/api';
import { obterToken, SESSAO_EXPIRADA_EVENT, TOKEN_KEY } from '../services/http';

interface AuthContextType {
  usuario: Usuario | null;
  estaAutenticado: boolean;
  carregando: boolean;
  sessaoExpirada: boolean;
  login: (dados: LoginData) => Promise<void>;
  solicitarCodigoCadastro: (dados: CadastroData) => Promise<string>;
  confirmarCadastro: (dados: ConfirmarCadastroData) => Promise<void>;
  atualizarDadosUsuario: (dados: Usuario) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY = '@connect_uerj:usuario';

// Lê a sessão salva no navegador. Sem token (como nas sessões antigas), é preciso entrar de novo
function lerUsuarioSalvo(): Usuario | null {
  const usuarioSalvo = localStorage.getItem(STORAGE_KEY);
  if (!usuarioSalvo || !obterToken()) return null;

  try {
    return JSON.parse(usuarioSalvo);
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [sessaoExpirada, setSessaoExpirada] = useState(false);

  const limparSessao = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(STORAGE_KEY);
    setUsuario(null);
  }, []);

  // Recupera a sessão salva no recarregamento da página
  useEffect(() => {
    const usuarioSalvo = lerUsuarioSalvo();
    if (usuarioSalvo) {
      setUsuario(usuarioSalvo);
    } else {
      limparSessao();
    }
    setCarregando(false);
    if (!usuarioSalvo) return;

    // Confirma o token e atualiza os dados, pois o papel pode ter mudado
    const token = obterToken();
    const textoSalvo = localStorage.getItem(STORAGE_KEY);
    api
      .getUsuarioLogado()
      .then((atual) => {
        const texto = JSON.stringify(atual);
        const mesmaSessao = obterToken() === token && localStorage.getItem(STORAGE_KEY) === textoSalvo;
        if (mesmaSessao && texto !== textoSalvo) {
          localStorage.setItem(STORAGE_KEY, texto);
          setUsuario(atual);
        }
      })
      .catch((err) => console.error('Erro ao confirmar a sessão:', err));
  }, [limparSessao]);

  // Volta ao login quando a API informa que o token não vale mais
  useEffect(() => {
    const handleSessaoExpirada = () => {
      limparSessao();
      setSessaoExpirada(true);
    };

    window.addEventListener(SESSAO_EXPIRADA_EVENT, handleSessaoExpirada);
    return () => window.removeEventListener(SESSAO_EXPIRADA_EVENT, handleSessaoExpirada);
  }, [limparSessao]);

  // Acompanha a entrada, a saída ou a troca de conta feita em outra aba
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === TOKEN_KEY || event.key === STORAGE_KEY) {
        setUsuario(lerUsuarioSalvo());
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const abrirSessao = (sessao: Sessao) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessao.usuario));
    localStorage.setItem(TOKEN_KEY, sessao.token);
    setSessaoExpirada(false);
    setUsuario(sessao.usuario);
  };

  const login = async (dados: LoginData) => {
    abrirSessao(await loginUsuario(dados));
  };

  const solicitarCodigoCadastro = async (dados: CadastroData): Promise<string> => {
    const resposta = await apiSolicitarCodigo(dados);
    return resposta.mensagem;
  };

  const confirmarCadastro = async (dados: ConfirmarCadastroData) => {
    abrirSessao(await confirmarCadastroUsuario(dados));
  };

  const atualizarDadosUsuario = (dados: Usuario) => {
    setUsuario(dados);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dados));
  };

  const logout = () => {
    setSessaoExpirada(false);
    limparSessao();
  };

  return (
    <AuthContext.Provider
      value={{
        usuario,
        estaAutenticado: !!usuario,
        carregando,
        sessaoExpirada,
        login,
        solicitarCodigoCadastro,
        confirmarCadastro,
        atualizarDadosUsuario,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider');
  }
  return context;
}