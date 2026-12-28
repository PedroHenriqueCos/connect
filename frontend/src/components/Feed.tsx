import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { TopicCard } from './TopicCard';
import type { TopicProps } from './TopicCard';
import { useCategorias } from '../context/CategoriasContext';

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

interface FeedProps {
  topics: TopicProps[];
  onDeleteTopic?: (id: string) => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
}

export function Feed({
  topics,
  onDeleteTopic,
  searchQuery = '',
  onSearchChange,
}: FeedProps) {
  const { categorias } = useCategorias();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  // Sem categoria escolhida (ou se ela foi excluída), o filtro ativo é "Em Alta", que mostra todos os tópicos
  const selectedCategory = categorias.find((c) => c.id === selectedId);
  const filtros = [{ id: null, nome: 'Em Alta', cor: null }, ...categorias];

  const termoBusca = normalizarTexto(searchQuery);

  const filteredTopics = topics.filter((topic) => {
    const matchesCategory =
      !selectedCategory || topic.categoryId === selectedCategory.id;

    if (!matchesCategory) return false;
    if (!termoBusca) return true;

    const nomeCategoria = categorias.find((c) => c.id === topic.categoryId)?.nome ?? topic.category;
    const camposPesquisaveis = normalizarTexto(
      `${topic.title} ${topic.content} ${topic.author} ${nomeCategoria}`
    );

    return camposPesquisaveis.includes(termoBusca);
  });

  return (
    <div className="space-y-6">
      
      {/* Barra de Busca para Mobile (exibida apenas abaixo de md) */}
      {onSearchChange && (
        <div className="md:hidden relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Pesquisar dúvidas, disciplinas, estágios..."
            className="w-full bg-white dark:bg-[#1E1E1E] border border-slate-200 dark:border-[#2F2F2F] text-slate-900 dark:text-zinc-100 text-xs pl-10 pr-9 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all placeholder:text-slate-400 dark:placeholder:text-zinc-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Botões de Filtro de Categorias */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {filtros.map((filtro) => {
          const isSelected = (selectedCategory?.id ?? null) === filtro.id;
          return (
            <button
              key={filtro.id ?? 'em-alta'}
              onClick={() => setSelectedId(filtro.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                isSelected
                  ? 'bg-uerj-blue text-white shadow-sm scale-105 dark:bg-yellow-400 dark:text-zinc-950 dark:shadow-yellow-400/10'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-100 dark:bg-[#1E1E1E] dark:text-zinc-300 dark:hover:bg-[#27272a] dark:border-[#2F2F2F]'
              }`}
            >
              {filtro.cor && (
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-white/70 dark:ring-black/20"
                  style={{ backgroundColor: filtro.cor }}
                />
              )}
              {filtro.nome}
            </button>
          );
        })}
      </div>

      {/* Indicador de Pesquisa Ativa */}
      {termoBusca && (
        <div className="flex items-center justify-between bg-blue-50/80 dark:bg-yellow-400/10 border border-blue-100 dark:border-yellow-400/20 px-4 py-2.5 rounded-xl text-xs">
          <span className="text-slate-700 dark:text-zinc-200">
            Exibindo <strong>{filteredTopics.length}</strong>{' '}
            {filteredTopics.length === 1 ? 'resultado' : 'resultados'} para{' '}
            <strong className="text-uerj-blue dark:text-yellow-400">"{searchQuery.trim()}"</strong>
            {selectedCategory && (
              <> em <strong>{selectedCategory.nome}</strong></>
            )}
          </span>
          {onSearchChange && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="text-uerj-blue dark:text-yellow-400 font-bold hover:underline cursor-pointer ml-3 shrink-0"
            >
              Limpar filtro
            </button>
          )}
        </div>
      )}

      {/* Lista de Tópicos Filtrados */}
      <div className="space-y-4">
        {filteredTopics.length > 0 ? (
          filteredTopics.map((topic) => (
            <TopicCard 
              key={topic.id} 
              {...topic} 
              onDeleteTopic={onDeleteTopic}
            />
          ))
        ) : (
          <div className="bg-white dark:bg-[#1E1E1E] p-8 rounded-2xl border border-slate-100 dark:border-[#2F2F2F] text-center space-y-2">
            <p className="text-sm font-semibold text-slate-700 dark:text-zinc-200">
              {termoBusca
                ? `Nenhum tópico encontrado para "${searchQuery.trim()}"`
                : 'Nenhum tópico encontrado nesta categoria'}
            </p>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              {termoBusca
                ? 'Tente buscar por outras palavras-chave ou limpe o filtro de pesquisa.'
                : 'Seja o primeiro a publicar clicando em "+ Novo Tópico"!'}
            </p>
            {termoBusca && onSearchChange && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    setSelectedId(null);
                  }}
                  className="text-xs font-bold bg-uerj-blue text-white dark:bg-yellow-400 dark:text-zinc-950 px-4 py-2 rounded-xl cursor-pointer transition-opacity hover:opacity-90"
                >
                  Mostrar todos os tópicos
                </button>
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
}