import type { TopicProps } from '../components/TopicCard';
import type { TopicoResponse } from './api';

export interface TopicFormData {
  title: string;
  categoryId: number | null;
  content: string;
  link: string;
}

// Converte a resposta da API para o formato usado pelos cartões
export function mapResponseToTopicProps(t: TopicoResponse): TopicProps {
  return {
    id: String(t.id),
    author: t.nomeAutor,
    authorId: t.autorId,
    course: t.cursoAutor,
    category: t.nomeCategoria,
    categoryId: t.categoriaId,
    categoryColor: t.corCategoria,
    title: t.titulo,
    content: t.conteudo,
    link: t.link ?? undefined,
    likesCount: t.votos,
    liked: t.curtido,
    saved: t.salvo,
    commentsCount: t.totalComentarios,
    createdAt: new Date(t.dataCriacao).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }),
    initialComments: []
  };
}

// Converte os dados do formulário para o formato aceito pela API
export function mapFormToPayload(dados: TopicFormData) {
  if (dados.categoryId === null) {
    throw new Error('Selecione uma categoria.');
  }

  return {
    titulo: dados.title,
    conteudo: dados.content,
    categoriaId: dados.categoryId,
    link: dados.link || null
  };
}

// Aceita apenas endereços http e https
export function isLinkValido(link: string): boolean {
  if (!/^https?:\/\/\S+$/i.test(link)) return false;

  try {
    new URL(link);
    return true;
  } catch {
    return false;
  }
}
