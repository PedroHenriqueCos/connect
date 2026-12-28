import { useState } from 'react';
import { Loader2, Pencil, Plus, Save, Tags, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCategorias } from '../context/CategoriasContext';
import { api, type Categoria } from '../services/api';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

const COR_INICIAL = '#2563EB';

const CAMPO =
  'w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all';
const ROTULO = 'block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5';

function mensagemDeErro(err: unknown): string {
  // O navegador lança TypeError quando não consegue falar com o servidor
  return err instanceof Error && !(err instanceof TypeError)
    ? err.message
    : 'Não foi possível conectar ao servidor. Tente novamente.';
}

// Seção do painel do moderador para cadastrar, editar e excluir categorias
export function CategoriasAdmin() {
  const { usuario } = useAuth();
  const { categorias, erroCategorias, recarregarCategorias } = useCategorias();

  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [cor, setCor] = useState(COR_INICIAL);
  const [salvando, setSalvando] = useState(false);
  const [aExcluir, setAExcluir] = useState<Categoria | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  const limparFormulario = () => {
    setEditandoId(null);
    setNome('');
    setDescricao('');
    setCor(COR_INICIAL);
  };

  const iniciarEdicao = (categoria: Categoria) => {
    setEditandoId(categoria.id);
    setNome(categoria.nome);
    setDescricao(categoria.descricao);
    setCor(categoria.cor);
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usuario || salvando) return;

    if (!nome.trim() || !descricao.trim()) {
      setFeedback({ tipo: 'erro', texto: 'Preencha o nome e a descrição da categoria.' });
      return;
    }

    try {
      setSalvando(true);
      setFeedback(null);
      const salva = await api.salvarCategoria(editandoId, usuario.id, {
        nome: nome.trim(),
        descricao: descricao.trim(),
        cor,
      });
      await recarregarCategorias();
      setFeedback({
        tipo: 'sucesso',
        texto: `Categoria "${salva.nome}" ${editandoId === null ? 'criada' : 'atualizada'} com sucesso.`,
      });
      limparFormulario();
    } catch (err) {
      setFeedback({ tipo: 'erro', texto: mensagemDeErro(err) });
    } finally {
      setSalvando(false);
    }
  };

  const confirmarExclusao = async () => {
    if (!usuario || !aExcluir) return;

    try {
      setExcluindo(true);
      setFeedback(null);
      await api.excluirCategoria(aExcluir.id, usuario.id);
      if (editandoId === aExcluir.id) limparFormulario();
      await recarregarCategorias();
      setFeedback({ tipo: 'sucesso', texto: `Categoria "${aExcluir.nome}" excluída com sucesso.` });
    } catch (err) {
      setFeedback({ tipo: 'erro', texto: mensagemDeErro(err) });
    } finally {
      setExcluindo(false);
      setAExcluir(null);
    }
  };

  return (
    <div>
      <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-slate-100 dark:border-[#2F2F2F] p-6 space-y-5">
        {/* Cabeçalho */}
        <div className="border-b border-slate-100 dark:border-[#2F2F2F] pb-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
            <Tags className="h-4 w-4 text-uerj-blue dark:text-yellow-400" />
            <span>Categorias do Fórum</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            As categorias aparecem nos filtros do feed e no formulário de tópicos. Uma categoria com tópicos não pode ser excluída.
          </p>
        </div>

        {/* Feedback de Sucesso ou Erro */}
        {feedback && (
          <div
            role={feedback.tipo === 'erro' ? 'alert' : 'status'}
            className={`rounded-xl px-4 py-3 text-xs font-medium border ${
              feedback.tipo === 'sucesso'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.texto}
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <label htmlFor="categoria-nome" className={ROTULO}>Nome:</label>
              <input
                id="categoria-nome"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                maxLength={40}
                placeholder="Ex: Eventos"
                className={CAMPO}
                required
              />
            </div>
            <div>
              <label htmlFor="categoria-cor" className={ROTULO}>Cor:</label>
              <input
                id="categoria-cor"
                type="color"
                value={cor}
                onChange={(e) => setCor(e.target.value)}
                className="h-[34px] w-full sm:w-20 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#242424] p-1 cursor-pointer"
              />
            </div>
          </div>

          <div>
            <label htmlFor="categoria-descricao" className={ROTULO}>Descrição:</label>
            <input
              id="categoria-descricao"
              type="text"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              maxLength={255}
              placeholder="Que assuntos cabem nesta categoria?"
              className={CAMPO}
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            {editandoId !== null && (
              <button
                type="button"
                onClick={limparFormulario}
                disabled={salvando}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={salvando}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-uerj-yellow hover:bg-yellow-400 text-uerj-blue-dark disabled:opacity-60 transition-colors shadow-sm cursor-pointer"
            >
              {salvando ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : editandoId !== null ? (
                <Save className="h-3.5 w-3.5" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{editandoId !== null ? 'Salvar Categoria' : 'Criar Categoria'}</span>
            </button>
          </div>
        </form>

        {/* Lista de Categorias */}
        {erroCategorias && (
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Não foi possível carregar as categorias.{' '}
            <button
              type="button"
              onClick={recarregarCategorias}
              className="font-bold text-uerj-blue dark:text-yellow-400 hover:underline cursor-pointer"
            >
              Tentar novamente
            </button>
          </p>
        )}
        <ul className="divide-y divide-slate-100 dark:divide-[#2F2F2F] border-t border-slate-100 dark:border-[#2F2F2F]">
          {categorias.map((categoria) => (
            <li key={categoria.id} className="py-3.5 last:pb-0 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-4 w-4 rounded-full shrink-0" style={{ backgroundColor: categoria.cor }} />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-zinc-100 break-words">{categoria.nome}</p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 break-words">{categoria.descricao}</p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => iniciarEdicao(categoria)}
                  title={`Editar categoria ${categoria.nome}`}
                  className="text-slate-400 dark:text-zinc-500 hover:text-uerj-blue dark:hover:text-yellow-400 hover:bg-slate-100 dark:hover:bg-[#27272a] p-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setAExcluir(categoria)}
                  title={`Excluir categoria ${categoria.nome}`}
                  className="text-slate-400 dark:text-zinc-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 p-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <ConfirmDeleteModal
        isOpen={aExcluir !== null}
        badgeText="Ação de Moderação"
        title="Excluir categoria?"
        description={`Você está prestes a excluir a categoria "${aExcluir?.nome ?? ''}". Essa ação não poderá ser desfeita.`}
        confirmLabel="Excluir categoria"
        isLoading={excluindo}
        onConfirm={confirmarExclusao}
        onCancel={() => setAExcluir(null)}
      />
    </div>
  );
}
