import { useState, useEffect } from 'react';
import {
  AlertCircle,
  Plus,
  Edit2,
  Trash2,
  Save,
  X,
  Loader2,
  Calendar,
  UserCheck,
  Tag,
  Star,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, mensagemDeErro, type AvisoResponse } from '../services/api';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface AvisosProps {
  onBackToFeed: () => void;
}

const CATEGORIAS_AVISO = [
  'Geral',
  'Infraestrutura',
  'Biblioteca',
  'Acadêmico',
  'Eventos',
  'Urgente',
];

// Mesma ordem da API: destacados primeiro e, em cada grupo, do mais novo ao mais antigo
function ordenarAvisos(lista: AvisoResponse[]): AvisoResponse[] {
  return [...lista].sort(
    (a, b) =>
      Number(b.destaque) - Number(a.destaque) ||
      new Date(b.dataCriacao).getTime() - new Date(a.dataCriacao).getTime() ||
      b.id - a.id
  );
}

export function Avisos({ onBackToFeed }: AvisosProps) {
  const { usuario } = useAuth();
  const isModerador = Boolean(
    usuario && (usuario.role === 'MODERADOR' || usuario.role === 'ADMIN')
  );

  const [avisos, setAvisos] = useState<AvisoResponse[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Estado do formulário de criação / edição (apenas moderadores)
  const [formularioAberto, setFormularioAberto] = useState(false);
  const [avisoEditandoId, setAvisoEditandoId] = useState<number | null>(null);
  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState('Geral');
  const [conteudo, setConteudo] = useState('');
  const [destaque, setDestaque] = useState(false);
  const [salvando, setSalvando] = useState(false);

  // Modal de confirmação de exclusão
  const [avisoParaExcluir, setAvisoParaExcluir] = useState<AvisoResponse | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  useEffect(() => {
    carregarAvisos();
  }, []);

  async function carregarAvisos() {
    try {
      setCarregando(true);
      setErro(null);
      const lista = await api.getAvisos();
      setAvisos(lista);
    } catch (err) {
      console.error(err);
      setErro('Não foi possível carregar os avisos no momento.');
    } finally {
      setCarregando(false);
    }
  }

  function abrirNovoAviso() {
    setAvisoEditandoId(null);
    setTitulo('');
    setCategoria('Geral');
    setDestaque(false);
    setConteudo('');
    setErro(null);
    setFormularioAberto(true);
  }

  function abrirEdicao(aviso: AvisoResponse) {
    setAvisoEditandoId(aviso.id);
    setTitulo(aviso.titulo);
    setCategoria(aviso.categoria || 'Geral');
    setDestaque(aviso.destaque);
    setConteudo(aviso.conteudo);
    setErro(null);
    setFormularioAberto(true);
  }

  function fecharFormulario() {
    setFormularioAberto(false);
    setAvisoEditandoId(null);
    setTitulo('');
    setCategoria('Geral');
    setDestaque(false);
    setConteudo('');
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    if (!usuario || !isModerador) return;

    if (!titulo.trim() || !conteudo.trim()) {
      setErro('Preencha o título e o conteúdo do aviso.');
      return;
    }

    try {
      setSalvando(true);
      setErro(null);

      if (avisoEditandoId !== null) {
        const atualizado = await api.atualizarAviso(avisoEditandoId, usuario.id, {
          titulo: titulo.trim(),
          conteudo: conteudo.trim(),
          categoria,
          destaque,
        });
        setAvisos((prev) =>
          ordenarAvisos(prev.map((item) => (item.id === avisoEditandoId ? atualizado : item)))
        );
      } else {
        const criado = await api.criarAviso(usuario.id, {
          titulo: titulo.trim(),
          conteudo: conteudo.trim(),
          categoria,
          destaque,
        });
        setAvisos((prev) => ordenarAvisos([criado, ...prev]));
      }

      fecharFormulario();
    } catch (err) {
      console.error(err);
      setErro(mensagemDeErro(err));
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarExclusaoAviso() {
    if (!usuario || !isModerador || !avisoParaExcluir) return;

    try {
      setExcluindo(true);
      setErro(null);
      await api.deletarAviso(avisoParaExcluir.id, usuario.id);
      setAvisos((prev) => prev.filter((item) => item.id !== avisoParaExcluir.id));
      setAvisoParaExcluir(null);
    } catch (err) {
      console.error(err);
      setAvisoParaExcluir(null);
      setErro(mensagemDeErro(err));
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Barra Superior de Navegação */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBackToFeed}
          className="inline-flex items-center gap-2 text-xs font-semibold text-uerj-blue hover:text-uerj-blue-dark dark:text-yellow-400 dark:hover:text-yellow-300 bg-white dark:bg-[#1E1E1E] px-3.5 py-2 rounded-xl shadow-sm border border-slate-100 dark:border-[#2F2F2F] transition-colors cursor-pointer"
        >
          ← Voltar ao Feed Principal
        </button>

        {isModerador && !formularioAberto && (
          <button
            onClick={abrirNovoAviso}
            className="inline-flex items-center gap-1.5 text-xs font-bold bg-uerj-blue hover:bg-uerj-blue-dark dark:bg-yellow-400 dark:hover:bg-yellow-300 text-white dark:text-zinc-950 px-4 py-2 rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Aviso</span>
          </button>
        )}
      </div>

      {/* Cabeçalho da Página de Avisos */}
      <div className="bg-uerj-blue dark:bg-[#18181b] rounded-3xl p-6 sm:p-8 text-white shadow-sm border border-transparent dark:border-[#27272a]">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-2xl bg-white/10 dark:bg-yellow-400/10 text-uerj-yellow dark:text-yellow-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Mural de Avisos • UERJ-ZO
            </h1>
            <p className="text-xs text-blue-100 dark:text-zinc-400 mt-0.5">
              Comunicados oficiais sobre laboratórios, biblioteca, infraestrutura e atividades acadêmicas.
            </p>
          </div>
        </div>
      </div>

      {/* Mensagem de Erro */}
      {erro && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs p-3.5 rounded-2xl">
          {erro}
        </div>
      )}

      {/* Formulário de Criação / Edição (Exclusivo para Moderadores) */}
      {isModerador && formularioAberto && (
        <form
          onSubmit={handleSalvar}
          className="bg-white dark:bg-[#1E1E1E] rounded-3xl p-6 border border-slate-200 dark:border-[#2F2F2F] shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#2F2F2F] pb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              {avisoEditandoId !== null ? 'Editar Aviso' : 'Publicar Novo Aviso'}
            </h2>
            <button
              type="button"
              onClick={fecharFormulario}
              className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
                Título do Aviso:
              </label>
              <input
                type="text"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex: Laboratórios de TI (FCEE)"
                className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
                Categoria:
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 cursor-pointer"
              >
                {CATEGORIAS_AVISO.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
              Descrição / Detalhes:
            </label>
            <textarea
              rows={4}
              value={conteudo}
              onChange={(e) => setConteudo(e.target.value)}
              placeholder="Escreva os detalhes do comunicado para os estudantes..."
              className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 resize-none leading-relaxed"
              required
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={destaque}
              onChange={(e) => setDestaque(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-uerj-blue dark:accent-yellow-400 cursor-pointer"
            />
            <span>
              <span className="font-bold">Marcar como destaque</span>
              <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
                Avisos em destaque aparecem no topo do mural.
              </span>
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={fecharFormulario}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-uerj-blue hover:bg-uerj-blue-dark dark:bg-yellow-400 dark:hover:bg-yellow-300 text-white dark:text-zinc-950 transition-colors cursor-pointer disabled:opacity-50"
            >
              {salvando ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{avisoEditandoId !== null ? 'Salvar Alterações' : 'Publicar Aviso'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Lista de Avisos */}
      {carregando ? (
        <div className="flex items-center justify-center p-10 bg-white dark:bg-[#1E1E1E] rounded-3xl border border-slate-100 dark:border-[#2F2F2F] text-slate-500 dark:text-zinc-400 gap-2 text-xs">
          <Loader2 className="h-4 w-4 animate-spin text-uerj-blue dark:text-yellow-400" />
          <span>Carregando avisos...</span>
        </div>
      ) : avisos.length === 0 ? (
        <div className="bg-white dark:bg-[#1E1E1E] p-10 rounded-3xl border border-slate-100 dark:border-[#2F2F2F] text-center text-xs text-slate-500 dark:text-zinc-400">
          Nenhum aviso publicado no momento.
        </div>
      ) : (
        <div className="space-y-4">
          {avisos.map((aviso) => (
            <div
              key={aviso.id}
              className={`rounded-3xl p-6 border shadow-sm transition-colors ${
                aviso.destaque
                  ? 'bg-amber-50/60 border-uerj-yellow dark:bg-yellow-400/5 dark:border-yellow-400/60'
                  : 'bg-white border-slate-100 dark:bg-[#1E1E1E] dark:border-[#2F2F2F]'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2 border-l-4 border-uerj-yellow pl-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {aviso.destaque && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-uerj-yellow text-uerj-blue-dark">
                        <Star className="h-3 w-3 fill-current" />
                        Destaque
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-blue-50 text-uerj-blue dark:bg-yellow-400/10 dark:text-yellow-400">
                      <Tag className="h-3 w-3" />
                      {aviso.categoria}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-zinc-500">
                      <Calendar className="h-3 w-3" />
                      {new Date(aviso.dataCriacao).toLocaleDateString('pt-BR')}
                      {aviso.dataAtualizacao && ' (editado)'}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                    {aviso.titulo}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                    {aviso.conteudo}
                  </p>

                  <div className="pt-1 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-zinc-500">
                    <UserCheck className="h-3.5 w-3.5 text-uerj-blue dark:text-yellow-400" />
                    <span>Publicado por {aviso.autorNome}</span>
                  </div>
                </div>

                {/* Botões de Ação (Visíveis apenas para Moderadores) */}
                {isModerador && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => abrirEdicao(aviso)}
                      title="Editar aviso"
                      className="p-2 rounded-xl text-slate-500 hover:text-uerj-blue hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-yellow-400 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setAvisoParaExcluir(aviso)}
                      title="Excluir aviso"
                      className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Estilizado de Exclusão de Aviso */}
      <ConfirmDeleteModal
        isOpen={avisoParaExcluir !== null}
        badgeText="Ação de Moderação"
        title="Excluir comunicado?"
        description={
          avisoParaExcluir
            ? `Tem certeza de que deseja remover o aviso "${avisoParaExcluir.titulo}" do mural oficial? Essa ação não poderá ser desfeita.`
            : ''
        }
        confirmLabel="Excluir aviso"
        isLoading={excluindo}
        onConfirm={confirmarExclusaoAviso}
        onCancel={() => setAvisoParaExcluir(null)}
      />
    </div>
  );
}