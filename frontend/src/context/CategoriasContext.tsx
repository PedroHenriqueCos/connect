import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type Categoria } from '../services/api';
import { useAuth } from './AuthContext';

interface CategoriasContextType {
  categorias: Categoria[];
  erroCategorias: boolean;
  recarregarCategorias: () => Promise<void>;
}

const CategoriasContext = createContext<CategoriasContextType | undefined>(undefined);

// Mantém uma única lista de categorias para filtros, formulário, cartões e painel do moderador
export function CategoriasProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const usuarioId = usuario?.id;
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [erroCategorias, setErroCategorias] = useState(false);

  const recarregarCategorias = useCallback(async () => {
    try {
      setCategorias(await api.getCategorias());
      setErroCategorias(false);
    } catch (err) {
      console.error('Erro ao carregar categorias:', err);
      setErroCategorias(true);
    }
  }, []);

  useEffect(() => {
    if (usuarioId) recarregarCategorias();
  }, [usuarioId, recarregarCategorias]);

  return (
    <CategoriasContext.Provider value={{ categorias, erroCategorias, recarregarCategorias }}>
      {children}
    </CategoriasContext.Provider>
  );
}

export function useCategorias() {
  const context = useContext(CategoriasContext);
  if (!context) {
    throw new Error('useCategorias deve ser usado dentro de um CategoriasProvider');
  }
  return context;
}
