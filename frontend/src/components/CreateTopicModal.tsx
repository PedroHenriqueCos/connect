import { useState } from 'react';
import { X, Send, Save, Loader2, BookOpen, AlertCircle, Briefcase, HelpCircle, Coffee } from 'lucide-react';
import { isLinkValido, type TopicFormData } from '../services/topicos';

interface CreateTopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (dados: TopicFormData) => Promise<void>;
  // Quando informado, o formulário abre em modo de edição
  initialData?: TopicFormData;
}

const CATEGORIES = [
  { label: 'Geral', icon: HelpCircle },
  { label: 'Estágios & Vagas', icon: Briefcase },
  { label: 'Restaurante (RU)', icon: Coffee },
  { label: 'Disciplinas', icon: BookOpen },
  { label: 'Avisos Acadêmicos', icon: AlertCircle },
];

export function CreateTopicModal({ isOpen, onClose, onSubmit, initialData }: CreateTopicModalProps) {
  const [title, setTitle] = useState(initialData?.title ?? '');
  const [category, setCategory] = useState(initialData?.category ?? 'Geral');
  const [content, setContent] = useState(initialData?.content ?? '');
  const [link, setLink] = useState(initialData?.link ?? '');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const isEditing = Boolean(initialData);

  if (!isOpen) return null;

  const handleClose = () => {
    if (enviando) return;
    setErro(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;

    const dados: TopicFormData = {
      title: title.trim(),
      category,
      content: content.trim(),
      link: link.trim(),
    };

    if (dados.title.length < 5) {
      setErro('O título deve ter entre 5 e 120 caracteres.');
      return;
    }
    if (!dados.content) {
      setErro('A mensagem não pode ficar vazia.');
      return;
    }
    if (dados.link && !isLinkValido(dados.link)) {
      setErro('Informe um link válido, começando com http:// ou https://.');
      return;
    }

    try {
      setEnviando(true);
      setErro(null);
      await onSubmit(dados);

      setTitle('');
      setContent('');
      setCategory('Geral');
      setLink('');
      onClose();
    } catch (err) {
      console.error('Erro ao enviar tópico:', err);
      // O navegador lança TypeError quando não consegue falar com o servidor
      setErro(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : 'Não foi possível conectar ao servidor. Tente novamente.'
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 m-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#1E1E1E] w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 dark:border-[#2F2F2F] overflow-hidden my-8 transition-colors">
        
        {/* Topo */}
        <div className="bg-uerj-blue dark:bg-[#18181b] p-6 text-white flex items-center justify-between border-b border-transparent dark:border-[#27272a]">
          <h2 className="text-base font-bold">{isEditing ? 'Editar Tópico' : 'Criar Novo Tópico'} • UERJ-ZO</h2>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
              Título do Tópico:
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="Ex: Grupo de estudos para Redes I ou Vaga de TI"
              className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
              Categoria:
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat.label}
                  onClick={() => setCategory(cat.label)}
                  className={`flex items-center gap-2 p-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    category === cat.label
                      ? 'bg-blue-50 border-uerj-blue text-uerj-blue dark:bg-yellow-400/10 dark:border-yellow-400 dark:text-yellow-400 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 dark:bg-[#242424] dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-[#2a2a2a]'
                  }`}
                >
                  <cat.icon className="h-4 w-4" />
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
              Mensagem / Descrição:
            </label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Descreva sua dúvida, oportunidade de estágio ou comunicado para a comunidade da UERJ-ZO..."
              className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl p-3 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all resize-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1.5">
              Link complementar (opcional):
            </label>
            <input
              type="text"
              inputMode="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              maxLength={500}
              placeholder="https://..."
              className="w-full bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
            />
          </div>

          {erro && (
            <div
              role="alert"
              className="rounded-xl px-4 py-3 text-xs font-medium border bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300"
            >
              {erro}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#2F2F2F]">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviando}
              className="disabled:opacity-60 flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-uerj-yellow hover:bg-yellow-400 text-uerj-blue-dark transition-colors shadow-sm cursor-pointer"
            >
              {enviando ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isEditing ? (
                <Save className="h-3.5 w-3.5" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{isEditing ? 'Salvar Alterações' : 'Publicar Tópico'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}