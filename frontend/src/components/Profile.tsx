import { useState, useEffect, useCallback } from 'react';
import { 
  BookOpen, 
  MessageSquare, 
  Bookmark, 
  MapPin, 
  Calendar, 
  Edit2,
  Loader2
} from 'lucide-react';
import { TopicCard, getSavedTopicsKey } from './TopicCard';
import type { TopicProps } from './TopicCard';
import { EditProfileModal } from './EditProfileModal';
import mascoteModImg from '../assets/mascote_mod.png';
import { useAuth } from '../context/AuthContext';
import { api, getImagemUrl, type TopicoResponse } from '../services/api';

interface ProfileProps {
  onBackToFeed: () => void;
}

export function Profile({ onBackToFeed }: ProfileProps) {
  const { usuario } = useAuth();
  const [activeTab, setActiveTab] = useState<'topics' | 'replies' | 'saved'>('topics');
  const [todosTopicosAdaptados, setTodosTopicosAdaptados] = useState<TopicProps[]>([]);
  const [meusTopicos, setMeusTopicos] = useState<TopicProps[]>([]);
  const [topicosSalvos, setTopicosSalvos] = useState<TopicProps[]>([]);
  const [carregandoTopicos, setCarregandoTopicos] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const isModerador = Boolean(usuario && (usuario.role === 'MODERADOR' || usuario.role === 'ADMIN'));

  const nomeExibicao = usuario?.nome || 'Aluno Convidado';
  const cursoExibicao = usuario?.curso || 'Graduação UERJ';
  const campusExibicao = usuario?.campus?.trim();
  const bioExibicao = usuario?.bio?.trim();
  const matriculaExibicao = usuario?.matricula || 'Não informada';
  const primeiraLetra = nomeExibicao.trim().charAt(0).toUpperCase() || 'U';
  const fotoUrl = getImagemUrl(usuario?.fotoUrl);
  const bannerUrl = getImagemUrl(usuario?.bannerUrl);

  const sincronizarSalvos = useCallback(
    (listaBase: TopicProps[]) => {
      if (!usuario) {
        setTopicosSalvos([]);
        return;
      }
      const key = getSavedTopicsKey(usuario.id);
      const savedIds: string[] = JSON.parse(localStorage.getItem(key) || '[]');
      const mapaTopicos = new Map(listaBase.map((t) => [t.id, t]));
      const ordenados = savedIds
        .map((id) => mapaTopicos.get(String(id)))
        .filter((t): t is TopicProps => Boolean(t));
      setTopicosSalvos(ordenados);
    },
    [usuario]
  );

  useEffect(() => {
    async function carregarTopicosPerfil() {
      if (!usuario) {
        setTodosTopicosAdaptados([]);
        setMeusTopicos([]);
        setTopicosSalvos([]);
        setCarregandoTopicos(false);
        return;
      }

      try {
        setCarregandoTopicos(true);
        const todosTopicos = await api.getTopicos();

        const adaptados: TopicProps[] = todosTopicos.map((t: TopicoResponse) => ({
          id: String(t.id),
          author: t.nomeAutor,
          authorId: t.autorId,
          course:
            t.nomeAutor.trim().toLowerCase() === usuario.nome.trim().toLowerCase()
              ? usuario.curso
              : 'UERJ',
          category: t.nomeCategoria,
          title: t.titulo,
          content: t.conteudo,
          likesCount: t.votos ?? 0,
          createdAt: new Date(t.dataCriacao).toLocaleDateString('pt-BR'),
          initialComments: []
        }));

        const criadosPorMim = adaptados.filter(
          (t) => t.author.trim().toLowerCase() === usuario.nome.trim().toLowerCase()
        );

        setTodosTopicosAdaptados(adaptados);
        setMeusTopicos(criadosPorMim);
        sincronizarSalvos(adaptados);
      } catch (error) {
        console.error('Erro ao carregar tópicos do perfil:', error);
      } finally {
        setCarregandoTopicos(false);
      }
    }

    carregarTopicosPerfil();
  }, [usuario, sincronizarSalvos]);

  // Atualiza a lista de salvos imediatamente ao clicar em "Salvar / Salvo"
  useEffect(() => {
    const handleSavedChanged = () => {
      sincronizarSalvos(todosTopicosAdaptados);
    };

    window.addEventListener('connect:saved-topics-changed', handleSavedChanged);
    return () => window.removeEventListener('connect:saved-topics-changed', handleSavedChanged);
  }, [todosTopicosAdaptados, sincronizarSalvos]);

  const handleDeleteTopicFromProfile = (id: string) => {
    setTodosTopicosAdaptados((prev) => prev.filter((t) => t.id !== id));
    setMeusTopicos((prev) => prev.filter((t) => t.id !== id));
    setTopicosSalvos((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="space-y-6">
      
      {/* Botão de Retorno */}
      <button
        onClick={onBackToFeed}
        className="inline-flex items-center gap-2 text-xs font-semibold text-uerj-blue hover:text-uerj-blue-dark dark:text-yellow-400 dark:hover:text-yellow-300 bg-white dark:bg-[#1E1E1E] px-3.5 py-2 rounded-xl shadow-sm border border-slate-100 dark:border-[#2F2F2F] transition-colors cursor-pointer"
      >
        ← Voltar ao Feed Principal
      </button>

      {/* Cartão de Perfil Principal */}
      <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl shadow-sm border border-slate-100 dark:border-[#2F2F2F] overflow-hidden transition-colors">
        
        {/* Banner Superior */}
        <div className="h-36 sm:h-40 bg-gradient-to-r from-uerj-blue to-uerj-blue-dark dark:from-[#18181b] dark:to-[#121212] relative border-b border-transparent dark:border-[#27272a] overflow-hidden">
          {bannerUrl && (
            <>
              <img
                src={bannerUrl}
                alt={`Banner de ${nomeExibicao}`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15 pointer-events-none" />
            </>
          )}

          <div className="absolute right-4 top-4 z-10">
            <button 
              onClick={() => setIsEditModalOpen(true)}
              className="flex items-center gap-1.5 bg-black/45 hover:bg-black/65 dark:bg-zinc-900/80 dark:hover:bg-zinc-800 backdrop-blur-md text-white text-xs font-semibold px-3 py-1.5 rounded-xl transition-all cursor-pointer border border-white/20 dark:border-zinc-700 shadow-xs"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Editar Perfil</span>
            </button>
          </div>
        </div>

        {/* Informações do Usuário */}
        <div className="px-6 sm:px-8 pb-8 pt-0 relative">
          
          {/* Avatar & Selo de Moderador */}
          <div className="-mt-14 mb-4 flex items-end justify-between relative z-10">
            <div className="w-24 h-24 rounded-2xl bg-uerj-blue dark:bg-zinc-800 text-white dark:text-yellow-400 text-3xl font-black flex items-center justify-center border-4 border-white dark:border-[#1E1E1E] shadow-md uppercase overflow-hidden">
              {fotoUrl ? (
                <img
                  src={fotoUrl}
                  alt={nomeExibicao}
                  className="w-full h-full object-cover"
                />
              ) : (
                primeiraLetra
              )}
            </div>
            
            {isModerador && (
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-2 text-white border pl-2 pr-3 py-1 rounded-2xl shadow-sm bg-uerj-blue border-uerj-yellow/40 dark:bg-zinc-800 dark:border-yellow-400/50 dark:text-yellow-400">
                  <img 
                    src={mascoteModImg} 
                    alt="Mascote Moderador UERJ" 
                    className="w-5 h-5 object-contain scale-125"
                  />
                  <span className="text-xs font-bold tracking-tight">
                    Moderador
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
              <h2 className="text-xl font-bold text-slate-900 dark:text-zinc-100">{nomeExibicao}</h2>
              <span className="text-xs text-slate-500 dark:text-zinc-400 font-medium flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5 text-uerj-blue dark:text-yellow-400" />
                {cursoExibicao} • UERJ
              </span>
            </div>

            {/* Bio personalizada estilo Instagram */}
            {bioExibicao && (
              <p className="text-xs text-slate-700 dark:text-zinc-200 max-w-2xl leading-relaxed whitespace-pre-line">
                {bioExibicao}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-500 dark:text-zinc-400 border-t border-slate-100 dark:border-[#2F2F2F]">
              <span className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
                Matrícula: {matriculaExibicao}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
                {campusExibicao ? `UERJ - ${campusExibicao}` : 'UERJ'}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" />
                Conectado ao Connect UERJ
              </span>
            </div>
          </div>

        </div>

      </div>

      {/* Abas de Navegação */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#2F2F2F] pb-2">
        <button
          onClick={() => setActiveTab('topics')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'topics'
              ? 'bg-uerj-blue text-white shadow-sm dark:bg-yellow-400 dark:text-zinc-950'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-100 dark:bg-[#1E1E1E] dark:text-zinc-300 dark:hover:bg-[#27272a] dark:border-[#2F2F2F]'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Meus Tópicos ({meusTopicos.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('replies')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'replies'
              ? 'bg-uerj-blue text-white shadow-sm dark:bg-yellow-400 dark:text-zinc-950'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-100 dark:bg-[#1E1E1E] dark:text-zinc-300 dark:hover:bg-[#27272a] dark:border-[#2F2F2F]'
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          <span>Minhas Respostas</span>
        </button>

        <button
          onClick={() => setActiveTab('saved')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'saved'
              ? 'bg-uerj-blue text-white shadow-sm dark:bg-yellow-400 dark:text-zinc-950'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-100 dark:bg-[#1E1E1E] dark:text-zinc-300 dark:hover:bg-[#27272a] dark:border-[#2F2F2F]'
          }`}
        >
          <Bookmark className="h-4 w-4" />
          <span>Salvos ({topicosSalvos.length})</span>
        </button>
      </div>

      {/* Conteúdo da Aba */}
      <div className="space-y-4">
        {activeTab === 'topics' && (
          carregandoTopicos ? (
            <div className="flex items-center justify-center p-8 bg-white dark:bg-[#1E1E1E] rounded-2xl border border-slate-100 dark:border-[#2F2F2F] text-slate-500 dark:text-zinc-400 gap-2 text-xs">
              <Loader2 className="h-4 w-4 animate-spin text-uerj-blue dark:text-yellow-400" />
              <span>Carregando seus tópicos...</span>
            </div>
          ) : meusTopicos.length > 0 ? (
            meusTopicos.map((topic) => (
              <TopicCard key={topic.id} {...topic} onDeleteTopic={handleDeleteTopicFromProfile} />
            ))
          ) : (
            <div className="bg-white dark:bg-[#1E1E1E] p-8 rounded-2xl border border-slate-100 dark:border-[#2F2F2F] text-center text-xs text-slate-500 dark:text-zinc-400">
              Você ainda não publicou nenhum tópico no fórum.
            </div>
          )
        )}

        {activeTab === 'replies' && (
          <div className="bg-white dark:bg-[#1E1E1E] p-8 rounded-2xl border border-slate-100 dark:border-[#2F2F2F] text-center text-xs text-slate-500 dark:text-zinc-400">
            Nenhuma resposta recente registrada.
          </div>
        )}

        {activeTab === 'saved' && (
          carregandoTopicos ? (
            <div className="flex items-center justify-center p-8 bg-white dark:bg-[#1E1E1E] rounded-2xl border border-slate-100 dark:border-[#2F2F2F] text-slate-500 dark:text-zinc-400 gap-2 text-xs">
              <Loader2 className="h-4 w-4 animate-spin text-uerj-blue dark:text-yellow-400" />
              <span>Carregando publicações salvas...</span>
            </div>
          ) : topicosSalvos.length > 0 ? (
            topicosSalvos.map((topic) => (
              <TopicCard key={topic.id} {...topic} onDeleteTopic={handleDeleteTopicFromProfile} />
            ))
          ) : (
            <div className="bg-white dark:bg-[#1E1E1E] p-8 rounded-2xl border border-slate-100 dark:border-[#2F2F2F] text-center text-xs text-slate-500 dark:text-zinc-400">
              Nenhum item salvo no momento. Clique em "Salvar" em qualquer publicação do feed para guardá-la aqui.
            </div>
          )
        )}
      </div>

      {/* Modal de Edição de Perfil */}
      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />

    </div>
  );
}