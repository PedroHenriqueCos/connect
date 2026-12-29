import { useState, useEffect, useRef } from 'react';
import { 
  ArrowLeft, 
  Plus, 
  ExternalLink, 
  Trash2, 
  Link as LinkIcon, 
  Image as ImageIcon, 
  FileText, 
  BookOpen,
  Calendar,
  User,
  Upload,
  MessageSquare,
  CheckCircle2,
  X
} from 'lucide-react';
import { type Disciplina } from '../data/disciplinasData';
import { useAuth } from '../context/AuthContext';
import { mensagemDeErro } from '../services/api';
import { materialService, type MaterialDisciplina } from '../services/materialService';

interface DisciplinaDetalhesProps {
  disciplina: Disciplina;
  onBack: () => void;
}

type Anexo = 'NENHUM' | 'LINK' | 'IMAGEM' | 'DOCUMENTO';

const TAMANHO_MAXIMO = 20 * 1024 * 1024; // 20 MB

export function DisciplinaDetalhes({ disciplina, onBack }: DisciplinaDetalhesProps) {
  const { usuario } = useAuth();
  const [materiais, setMateriais] = useState<MaterialDisciplina[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Campos do formulário
  const [titulo, setTitulo] = useState('');
  const [url, setUrl] = useState('');
  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(null);
  const [descricao, setDescricao] = useState('');
  const [tipo, setTipo] = useState<Anexo>('NENHUM');
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const carregarMateriais = async () => {
    try {
      setLoading(true);
      const data = await materialService.listarPorDisciplina(disciplina.codigo);
      setMateriais(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarMateriais();
  }, [disciplina.codigo]);

  const handleTipoChange = (novoTipo: Anexo) => {
    setTipo(novoTipo);
    setUrl('');
    setArquivoSelecionado(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleEscolherArquivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0] || null;
    if (arquivo && arquivo.size > TAMANHO_MAXIMO) {
      alert('O arquivo deve ter no máximo 20 MB.');
      e.target.value = '';
      setArquivoSelecionado(null);
      return;
    }
    setArquivoSelecionado(arquivo);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !descricao.trim()) {
      alert('Preencha o título e a descrição.');
      return;
    }

    try {
      setSubmitting(true);
      let urlFinal = url.trim();

      // Se for imagem ou documento vindo do computador, faz upload primeiro
      if (tipo === 'IMAGEM' || tipo === 'DOCUMENTO') {
        if (!arquivoSelecionado) {
          alert('Selecione um arquivo do seu computador ou escolha "Sem anexo".');
          setSubmitting(false);
          return;
        }
        urlFinal = await materialService.fazerUploadArquivo(arquivoSelecionado);
      } else if (tipo === 'LINK' && !urlFinal) {
        alert('Informe o link ou escolha "Sem anexo".');
        setSubmitting(false);
        return;
      }

      await materialService.criarMaterial({
        titulo: titulo.trim(),
        url: urlFinal || undefined,
        descricao: descricao.trim(),
        codigoDisciplina: disciplina.codigo,
        tipo: tipo === 'NENHUM' ? undefined : tipo
      });

      setTitulo('');
      setUrl('');
      setArquivoSelecionado(null);
      setDescricao('');
      setTipo('NENHUM');
      setShowModal(false);
      await carregarMateriais();
    } catch (err) {
      alert(mensagemDeErro(err));
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExcluir = async (materialId: number) => {
    if (!window.confirm('Tem certeza de que deseja excluir esta publicação?')) return;
    try {
      await materialService.excluirMaterial(materialId);
      setMateriais(prev => prev.filter(m => m.id !== materialId));
    } catch (err) {
      alert(mensagemDeErro(err));
      console.error(err);
    }
  };

  const podeExcluir = (mat: MaterialDisciplina) => {
    return usuario?.id === mat.autorId || usuario?.role === 'MODERADOR';
  };

  // Os arquivos exigem login, então são baixados com o token em vez de abertos por um link comum
  const handleAbrirArquivo = async (mat: MaterialDisciplina) => {
    try {
      await materialService.abrirArquivo(mat);
    } catch (err) {
      alert(mensagemDeErro(err));
      console.error(err);
    }
  };

  const getIconeTipo = (t: string) => {
    switch (t) {
      case 'IMAGEM':
        return <ImageIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'DOCUMENTO':
        return <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      default:
        return <LinkIcon className="h-4 w-4 text-uerj-blue dark:text-yellow-400" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Botão Voltar */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-semibold text-uerj-blue hover:text-uerj-blue-dark dark:text-yellow-400 dark:hover:text-yellow-300 bg-white dark:bg-[#1E1E1E] px-3.5 py-2 rounded-xl shadow-sm border border-slate-100 dark:border-[#2F2F2F] transition-colors cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar ao Guia de Disciplinas
      </button>

      {/* Cartão de Destaque da Disciplina */}
      <div className="bg-gradient-to-r from-uerj-blue to-uerj-blue-dark dark:from-[#18181b] dark:to-[#121212] rounded-3xl p-6 sm:p-8 text-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-transparent dark:border-[#27272a] transition-colors">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-md bg-white/20 dark:bg-zinc-800 backdrop-blur-md text-xs font-mono font-bold text-white dark:text-zinc-200">
              {disciplina.codigo}
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-uerj-yellow/20 text-uerj-yellow dark:bg-yellow-400/10 dark:text-yellow-400 text-xs font-bold">
              {disciplina.periodo}º Período
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2.5">
            <BookOpen className="h-7 w-7 text-uerj-yellow dark:text-yellow-400 shrink-0" />
            {disciplina.nome}
          </h1>
          <p className="text-blue-100 dark:text-zinc-400 text-xs sm:text-sm mt-2 max-w-xl">
            Espaço colaborativo para falar sobre a disciplina e compartilhar dicas, resumos, provas antigas e links.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-uerj-yellow hover:bg-yellow-400 dark:bg-yellow-400 dark:hover:bg-yellow-300 text-slate-900 dark:text-zinc-950 font-bold text-xs transition-colors shadow-sm shrink-0 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Compartilhar
        </button>
      </div>

      {/* Modal de Publicação */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center max-lg:items-center-safe justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl shadow-xl border border-slate-100 dark:border-[#2F2F2F] w-full max-w-md p-6 space-y-4 my-8 transition-colors">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 dark:text-zinc-100">Compartilhar sobre a Disciplina</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1">Título</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Como estudar para a P1"
                  value={titulo}
                  onChange={e => setTitulo(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#242424] text-xs text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-uerj-blue dark:focus:border-yellow-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1">Descrição</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Conte como é a disciplina, dê dicas de estudo ou explique o material..."
                  value={descricao}
                  onChange={e => setDescricao(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#242424] text-xs text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-uerj-blue dark:focus:border-yellow-400 resize-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1">Anexo (opcional)</label>
                <select
                  value={tipo}
                  onChange={e => handleTipoChange(e.target.value as Anexo)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#242424] text-xs text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-uerj-blue dark:focus:border-yellow-400 cursor-pointer transition-all"
                >
                  <option value="NENHUM" className="bg-white dark:bg-[#242424]">Sem anexo</option>
                  <option value="LINK" className="bg-white dark:bg-[#242424]">Link / Google Drive</option>
                  <option value="IMAGEM" className="bg-white dark:bg-[#242424]">Foto / Imagem do PC</option>
                  <option value="DOCUMENTO" className="bg-white dark:bg-[#242424]">PDF / Documento do PC</option>
                </select>
              </div>

              {/* Campo do anexo: link, arquivo do computador ou nenhum */}
              {tipo === 'NENHUM' ? null : tipo === 'LINK' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1">Link</label>
                  <input
                    type="url"
                    required
                    placeholder="https://drive.google.com/... ou https://..."
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#242424] text-xs text-slate-800 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-uerj-blue dark:focus:border-yellow-400 transition-all"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-200 mb-1">
                    Selecionar arquivo do computador ({tipo === 'IMAGEM' ? 'PNG, JPG, WEBP, GIF' : 'PDF, DOC, DOCX, TXT, ZIP, RAR'})
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={tipo === 'IMAGEM' ? '.jpg,.jpeg,.png,.webp,.gif' : '.pdf,.doc,.docx,.txt,.zip,.rar'}
                    onChange={handleEscolherArquivo}
                    className="hidden"
                    id="file-upload-input"
                  />
                  <label
                    htmlFor="file-upload-input"
                    className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-200 dark:border-zinc-700 rounded-xl hover:border-uerj-blue dark:hover:border-yellow-400 bg-slate-50 dark:bg-[#242424] hover:bg-blue-50/40 dark:hover:bg-zinc-800/60 cursor-pointer transition-colors"
                  >
                    {arquivoSelecionado ? (
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        <span className="truncate max-w-[260px]">{arquivoSelecionado.name}</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                        <Upload className="h-5 w-5 text-uerj-blue dark:text-yellow-400" />
                        <span className="font-semibold text-slate-700 dark:text-zinc-200">Clique para escolher o arquivo</span>
                        <span className="text-[10px] text-slate-400 dark:text-zinc-500">Até 20MB</span>
                      </div>
                    )}
                  </label>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#2F2F2F]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800 rounded-xl cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-bold bg-uerj-blue hover:bg-uerj-blue-dark dark:bg-yellow-400 dark:hover:bg-yellow-300 text-white dark:text-zinc-950 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Enviando...' : 'Publicar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lista de Materiais */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-800 dark:text-zinc-100">Publicações dos Estudantes</h2>

        {loading ? (
          <div className="bg-white dark:bg-[#1E1E1E] p-8 rounded-2xl border border-slate-100 dark:border-[#2F2F2F] text-center text-xs text-slate-500 dark:text-zinc-400">
            Carregando publicações...
          </div>
        ) : materiais.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {materiais.map(mat => (
              <div 
                key={mat.id}
                className="bg-white dark:bg-[#1E1E1E] p-4 rounded-2xl border-2 border-uerj-blue/20 dark:border-zinc-700 hover:border-uerj-blue dark:hover:border-yellow-400 shadow-xs transition-all min-w-0 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#242424] text-[11px] font-semibold text-slate-700 dark:text-zinc-200 border border-transparent dark:border-zinc-700">
                      {mat.url ? getIconeTipo(mat.tipo) : <MessageSquare className="h-4 w-4 text-uerj-blue dark:text-yellow-400" />}
                      {mat.url ? mat.tipo : 'RELATO'}
                    </span>

                    {podeExcluir(mat) && (
                      <button
                        onClick={() => handleExcluir(mat.id)}
                        title="Excluir publicação"
                        className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:text-zinc-500 dark:hover:text-red-400 dark:hover:bg-red-950/40 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <h3 className="text-xs font-bold text-slate-900 dark:text-zinc-100 mb-1 break-words">{mat.titulo}</h3>
                  {mat.descricao && (
                    <p className="text-[11px] text-slate-600 dark:text-zinc-400 mb-3 leading-relaxed whitespace-pre-line break-words">{mat.descricao}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-[#2F2F2F] flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2 text-slate-400 dark:text-zinc-500">
                    <span className="flex items-center gap-1"><User className="h-3 w-3" /> {mat.nomeAutor}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1 whitespace-nowrap"><Calendar className="h-3 w-3" /> {new Date(mat.dataCriacao).toLocaleDateString('pt-BR')}</span>
                  </div>

                  {materialService.ehArquivoEnviado(mat) ? (
                    <button
                      type="button"
                      onClick={() => handleAbrirArquivo(mat)}
                      className="inline-flex shrink-0 items-center gap-1 font-bold text-uerj-blue hover:text-uerj-blue-dark dark:text-yellow-400 dark:hover:text-yellow-300 transition-colors cursor-pointer"
                    >
                      Ver Arquivo
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  ) : mat.url && /^https?:\/\//i.test(mat.url) ? (
                    <a
                      href={mat.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 font-bold text-uerj-blue hover:text-uerj-blue-dark dark:text-yellow-400 dark:hover:text-yellow-300 transition-colors"
                    >
                      Abrir
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#1E1E1E] p-8 rounded-2xl border border-slate-100 dark:border-[#2F2F2F] text-center text-xs text-slate-500 dark:text-zinc-400">
            Ainda não há publicações sobre esta disciplina. Seja o primeiro a compartilhar!
          </div>
        )}
      </div>
    </div>
  );
}