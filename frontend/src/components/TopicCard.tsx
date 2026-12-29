import { useState, useEffect } from 'react';
import { ThumbsUp, MessageSquare, Bookmark, Send, Loader2, Trash2, Pencil, Link as LinkIcon } from 'lucide-react';
import { api, type ComentarioResponse, type TopicoResponse } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCategorias } from '../context/CategoriasContext';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { CreateTopicModal } from './CreateTopicModal';
import { isLinkValido, mapFormToPayload, mapResponseToTopicProps, type TopicFormData } from '../services/topicos';

export interface TopicProps {
  id: string;
  author: string;
  course: string;
  category: string;
  categoryId?: number;
  categoryColor?: string;
  title: string;
  content: string;
  link?: string;
  commentsCount?: number;
  likesCount?: number;
  liked?: boolean;
  saved?: boolean;
  createdAt: string;
  initialComments?: any[];
  authorId?: number;
}

interface ExtendedTopicProps extends TopicProps {
  onDeleteTopic?: (id: string) => void;
}

// Campos alterados de um tópico; os que não vierem continuam como estão
export type TopicPatch = Pick<TopicProps, 'id'> & Partial<Omit<TopicProps, 'createdAt'>>;

// Avisa as outras telas (feed e perfil) que um tópico mudou
export const TOPIC_CHANGED_EVENT = 'connect:topic-changed';

function notificarTopicoAlterado(patch: TopicPatch) {
  window.dispatchEvent(new CustomEvent<TopicPatch>(TOPIC_CHANGED_EVENT, { detail: patch }));
}

// A data de criação não muda e cada tela a exibe em um formato, por isso fica fora do aviso
function paraPatch(topico: TopicoResponse): TopicPatch {
  const patch: TopicPatch & { createdAt?: string } = mapResponseToTopicProps(topico);
  delete patch.createdAt;
  return patch;
}

export function TopicCard(props: ExtendedTopicProps | { topic: ExtendedTopicProps; onDeleteTopic?: (id: string) => void }) {
  const { usuario } = useAuth();
  const { categorias } = useCategorias();

  // Trata compatibilidade caso venha via `topic={...}` ou direto `{...topic}`
  const hasTopicProp = 'topic' in props && props.topic;
  const data: TopicProps = hasTopicProp ? props.topic : (props as TopicProps);
  const onDeleteTopic = hasTopicProp ? props.onDeleteTopic : (props as ExtendedTopicProps).onDeleteTopic;

  const {
    id = '0',
    author = 'Usuário',
    course = 'Ciência da Computação (UERJ-ZO)',
    category = 'Geral',
    categoryId,
    categoryColor = '#64748B',
    title = '',
    content = '',
    link,
    commentsCount = 0,
    likesCount = 0,
    liked = false,
    saved = false,
    createdAt = '',
    authorId
  } = data || {};

  // A lista de categorias tem o nome e a cor mais recentes; os dados do tópico servem de reserva
  const categoriaAtual = categorias.find((c) => c.id === categoryId);
  const nomeCategoria = categoriaAtual?.nome ?? category;
  const corCategoria = categoriaAtual?.cor ?? categoryColor;

  // Curtidas e salvos (registrados no banco de dados, por usuário)
  const [likes, setLikes] = useState<number>(likesCount);
  const [hasVoted, setHasVoted] = useState<boolean>(liked);
  const [isVoting, setIsVoting] = useState(false);
  const [isSaved, setIsSaved] = useState<boolean>(saved);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setLikes(likesCount);
    setHasVoted(liked);
    setIsSaved(saved);
  }, [likesCount, liked, saved]);

  // Comentários e Modais de Exclusão
  const [showComments, setShowComments] = useState(false);
  const [totalComments, setTotalComments] = useState<number>(commentsCount);
  const [comments, setComments] = useState<ComentarioResponse[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  useEffect(() => {
    setTotalComments(commentsCount);
  }, [commentsCount]);

  const atualizarTotalComentarios = (total: number) => {
    setTotalComments(total);
    notificarTopicoAlterado({ id, commentsCount: total });
  };

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConfirmTopicOpen, setIsConfirmTopicOpen] = useState(false);
  const [isDeletingTopic, setIsDeletingTopic] = useState(false);
  const [commentIdToDelete, setCommentIdToDelete] = useState<number | null>(null);
  const [isDeletingComment, setIsDeletingComment] = useState(false);

  // Verificações de permissão
  const isAuthor = Boolean(usuario && usuario.id === authorId);
  const isModerator = usuario?.role === 'MODERADOR';
  const canDeleteTopic = isAuthor || isModerator;

  // Salvar / Remover dos salvos
  const handleToggleSave = async () => {
    if (!usuario || isSaving) return;

    const estadoAnterior = isSaved;

    try {
      setIsSaving(true);
      setIsSaved(!estadoAnterior);

      const atualizado = await api.alternarSalvamento(Number(id));
      setIsSaved(atualizado.salvo);
      notificarTopicoAlterado(paraPatch(atualizado));
    } catch (err) {
      console.error('Erro ao salvar tópico:', err);
      setIsSaved(estadoAnterior);
    } finally {
      setIsSaving(false);
    }
  };

  // Curtir / Descurtir
  const handleVote = async () => {
    if (!usuario || isVoting) return;

    const curtidoAnterior = hasVoted;
    const totalAnterior = likes;

    try {
      setIsVoting(true);
      setHasVoted(!curtidoAnterior);
      setLikes(Math.max(0, totalAnterior + (curtidoAnterior ? -1 : 1)));

      const atualizado = await api.alternarCurtida(Number(id));
      setLikes(atualizado.votos);
      setHasVoted(atualizado.curtido);
      notificarTopicoAlterado(paraPatch(atualizado));
    } catch (err) {
      console.error('Erro ao curtir tópico:', err);
      setLikes(totalAnterior);
      setHasVoted(curtidoAnterior);
    } finally {
      setIsVoting(false);
    }
  };

  // Editar o tópico (somente o autor). Em caso de erro, o formulário mostra a mensagem.
  const handleEditTopic = async (dados: TopicFormData) => {
    if (!usuario) return;

    const atualizado = await api.atualizarTopico(Number(id), mapFormToPayload(dados));
    notificarTopicoAlterado(paraPatch(atualizado));
  };

  // Abrir / Fechar gaveta de comentários
  const toggleComments = async () => {
    const nextState = !showComments;
    setShowComments(nextState);

    if (nextState && comments.length === 0) {
      try {
        setLoadingComments(true);
        const data = await api.getComentarios(Number(id));
        setComments(data);
        if (data.length !== totalComments) atualizarTotalComentarios(data.length);
      } catch (err) {
        console.error('Erro ao buscar comentários:', err);
      } finally {
        setLoadingComments(false);
      }
    }
  };

  // Enviar comentário; o autor é identificado pelo token
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || isSubmittingComment || !usuario) return;

    try {
      setIsSubmittingComment(true);
      const novo = await api.criarComentario(Number(id), {
        conteudo: newCommentText.trim()
      });
      setComments(prev => [...prev, novo]);
      atualizarTotalComentarios(totalComments + 1);
      setNewCommentText('');
    } catch (err) {
      console.error('Erro ao enviar comentário:', err);
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // Confirmar exclusão do tópico (Autor ou Moderador)
  const confirmarExclusaoTopico = async () => {
    if (!usuario) return;

    try {
      setIsDeletingTopic(true);
      await api.deletarTopico(Number(id));

      setIsConfirmTopicOpen(false);

      if (onDeleteTopic) {
        onDeleteTopic(id);
      } else {
        window.location.reload();
      }
    } catch (err) {
      console.error('Erro ao apagar tópico:', err);
      setIsDeletingTopic(false);
    }
  };

  // Confirmar exclusão de comentário
  const confirmarExclusaoComentario = async () => {
    if (commentIdToDelete === null) return;

    try {
      setIsDeletingComment(true);
      await api.deletarComentario(Number(id), commentIdToDelete);
      setComments(prev => prev.filter(c => c.id !== commentIdToDelete));
      atualizarTotalComentarios(Math.max(0, totalComments - 1));
      setCommentIdToDelete(null);
    } catch (err) {
      console.error('Erro ao apagar comentário:', err);
    } finally {
      setIsDeletingComment(false);
    }
  };

  return (
    <>
      <article className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-4 sm:p-6 shadow-sm border-2 border-uerj-blue/30 hover:border-uerj-blue dark:border-zinc-700 dark:hover:border-yellow-400 transition-all space-y-4">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 shrink-0 rounded-full bg-slate-100 dark:bg-[#27272a] border border-slate-200 dark:border-zinc-700 flex items-center justify-center font-bold text-slate-700 dark:text-zinc-200">
              {author ? author.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="min-w-0 break-words">
              <h4 className="font-bold text-slate-800 dark:text-zinc-100 text-sm">{author}</h4>
              <p className="text-slate-400 dark:text-zinc-400 text-xs">{course}</p>
              {/* No celular, a data fica abaixo do curso para não espremer o nome */}
              <p className="sm:hidden text-xs text-slate-400 dark:text-zinc-500 whitespace-nowrap">{createdAt}</p>
            </div>
          </div>

          {/* Data e Botões de Editar e Deletar Tópico */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-400 dark:text-zinc-500 whitespace-nowrap">{createdAt}</span>
            {isAuthor && (
              <button
                onClick={() => setIsEditOpen(true)}
                className="text-slate-400 dark:text-zinc-500 hover:text-uerj-blue dark:hover:text-yellow-400 hover:bg-slate-100 dark:hover:bg-[#27272a] p-1.5 rounded-lg transition-colors cursor-pointer"
                title="Editar seu tópico"
                aria-label="Editar seu tópico"
              >
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {canDeleteTopic && (
              <button
                onClick={() => setIsConfirmTopicOpen(true)}
                disabled={isDeletingTopic}
                className="text-slate-400 dark:text-zinc-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                title={isModerator && !isAuthor ? 'Moderação: Excluir tópico' : 'Excluir seu tópico'}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Categoria */}
        <div>
          <span
            className="inline-flex items-center gap-1.5 text-slate-700 dark:text-zinc-200 text-[11px] font-semibold px-2.5 py-1 rounded-full border"
            style={{ backgroundColor: `${corCategoria}1A`, borderColor: `${corCategoria}66` }}
          >
            <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: corCategoria }} />
            {nomeCategoria}
          </span>
        </div>

        {/* Conteúdo */}
        <div className="space-y-1.5">
          <h3 className="font-bold text-slate-900 dark:text-zinc-100 text-base leading-snug break-words">{title}</h3>
          <p className="text-slate-600 dark:text-zinc-300 text-xs leading-relaxed break-words">{content}</p>
          {link && isLinkValido(link) && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              title={link}
              className="inline-flex items-center gap-1.5 max-w-full text-xs font-semibold text-uerj-blue dark:text-yellow-400 hover:underline"
            >
              <LinkIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{link}</span>
            </a>
          )}
        </div>

        {/* Ações */}
        <div className="flex flex-wrap items-center justify-between gap-y-1 pt-3 border-t border-slate-100 dark:border-[#2F2F2F] text-[11px] sm:text-xs whitespace-nowrap text-slate-500 dark:text-zinc-400">
          <button
            onClick={handleVote}
            disabled={isVoting}
            className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              hasVoted
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                : 'hover:bg-slate-50 dark:hover:bg-[#27272a] text-slate-600 dark:text-zinc-300'
            }`}
          >
            <ThumbsUp className={`h-4 w-4 ${hasVoted ? 'fill-blue-600 text-blue-600 dark:fill-blue-400 dark:text-blue-400' : ''}`} />
            <span>{likes} {likes === 1 ? 'curtida' : 'curtidas'}</span>
          </button>

          <button
            onClick={toggleComments}
            className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
              showComments
                ? 'bg-slate-100 dark:bg-[#27272a] font-bold text-slate-800 dark:text-zinc-100'
                : 'hover:bg-slate-50 dark:hover:bg-[#27272a] text-slate-600 dark:text-zinc-300'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            <span>{totalComments} {totalComments === 1 ? 'comentário' : 'comentários'}</span>
          </button>

          <button
            onClick={handleToggleSave}
            disabled={isSaving}
            className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              isSaved
                ? 'bg-amber-50 dark:bg-yellow-400/15 text-uerj-blue dark:text-yellow-400 font-bold'
                : 'hover:bg-slate-50 dark:hover:bg-[#27272a] text-slate-600 dark:text-zinc-300'
            }`}
            title={isSaved ? 'Remover dos salvos' : 'Salvar publicação'}
          >
            <Bookmark
              className={`h-4 w-4 ${
                isSaved
                  ? 'fill-uerj-blue text-uerj-blue dark:fill-yellow-400 dark:text-yellow-400'
                  : ''
              }`}
            />
            <span>{isSaved ? 'Salvo' : 'Salvar'}</span>
          </button>
        </div>

        {/* Gaveta de Comentários */}
        {showComments && (
          <div className="pt-4 mt-2 border-t border-slate-100 dark:border-[#2F2F2F] space-y-4">
            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                placeholder={usuario ? "Escreva uma resposta..." : "Faça login para responder..."}
                disabled={!usuario || isSubmittingComment}
                value={newCommentText}
                onChange={e => setNewCommentText(e.target.value)}
                className="flex-1 min-w-0 bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 dark:disabled:bg-zinc-800 disabled:cursor-not-allowed placeholder:text-slate-400 dark:placeholder:text-zinc-500"
              />
              <button
                type="submit"
                disabled={!usuario || isSubmittingComment || !newCommentText.trim()}
                className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                {isSubmittingComment ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>Responder</span>
              </button>
            </form>

            {loadingComments ? (
              <div className="flex justify-center py-3 text-slate-400 dark:text-zinc-500">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
              </div>
            ) : comments.length === 0 ? (
              <p className="text-center text-xs text-slate-400 dark:text-zinc-500 py-2">Seja o primeiro a responder este tópico!</p>
            ) : (
              <div className="space-y-2.5">
                {comments.map(c => {
                  const isCommentAuthor = usuario?.id === c.autorId;
                  const canDeleteComment = isCommentAuthor || isModerator;

                  return (
                    <div key={c.id} className="bg-slate-50 dark:bg-[#242424] border border-slate-100 dark:border-zinc-700/60 p-3 rounded-xl space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="min-w-0 break-words font-bold text-slate-700 dark:text-zinc-200">
                          {c.autorNome} <span className="text-slate-400 dark:text-zinc-500 font-normal">({c.autorCurso})</span>
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-slate-400 dark:text-zinc-500">
                            {new Date(c.dataCriacao).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {canDeleteComment && (
                            <button
                              onClick={() => setCommentIdToDelete(c.id)}
                              className="text-slate-400 dark:text-zinc-500 hover:text-red-500 dark:hover:text-red-400 p-1 rounded transition-colors cursor-pointer"
                              title={isCommentAuthor ? 'Excluir sua resposta' : 'Moderação: Excluir resposta'}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed break-words">{c.conteudo}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </article>

      {/* Formulário de edição, montado só quando aberto para sempre partir dos dados atuais */}
      {isEditOpen && (
        <CreateTopicModal
          isOpen
          onClose={() => setIsEditOpen(false)}
          onSubmit={handleEditTopic}
          initialData={{ title, categoryId: categoryId ?? null, content, link: link ?? '' }}
        />
      )}

      {/* Modal Estilizado de Exclusão de Tópico */}
      <ConfirmDeleteModal
        isOpen={isConfirmTopicOpen}
        badgeText={isModerator && !isAuthor ? 'Ação de Moderação' : undefined}
        title="Apagar tópico?"
        description={
          isModerator && !isAuthor
            ? `Você está prestes a remover o tópico "${title}" publicado por ${author}. Essa ação é permanente e não poderá ser desfeita.`
            : `Tem certeza de que deseja apagar o seu tópico "${title}"? Essa ação é permanente e não poderá ser desfeita.`
        }
        confirmLabel="Apagar tópico"
        isLoading={isDeletingTopic}
        onConfirm={confirmarExclusaoTopico}
        onCancel={() => setIsConfirmTopicOpen(false)}
      />

      {/* Modal Estilizado de Exclusão de Comentário */}
      <ConfirmDeleteModal
        isOpen={commentIdToDelete !== null}
        title="Apagar resposta?"
        description="Tem certeza de que deseja remover este comentário? Essa ação não poderá ser desfeita."
        confirmLabel="Apagar resposta"
        isLoading={isDeletingComment}
        onConfirm={confirmarExclusaoComentario}
        onCancel={() => setCommentIdToDelete(null)}
      />
    </>
  );
}