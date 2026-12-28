import { useState, useEffect } from 'react';
import { 
  BookOpen, 
  MessageSquare, 
  Bookmark, 
  MapPin, 
  Calendar, 
  Edit2,
  Loader2,
  ShieldCheck,
  Search,
  UserCheck,
  UserMinus,
  Tags
} from 'lucide-react';
import { TopicCard, TOPIC_CHANGED_EVENT } from './TopicCard';
import type { TopicPatch, TopicProps } from './TopicCard';
import { CategoriasAdmin } from './CategoriasAdmin';
import { EditProfileModal } from './EditProfileModal';
import mascoteModImg from '../assets/mascote_mod.png';
import { useAuth } from '../context/AuthContext';
import { api, getImagemUrl, type TopicoResponse, type Usuario } from '../services/api';
import { mapResponseToTopicProps } from '../services/topicos';

interface ProfileProps {
  onBackToFeed: () => void;
}

export function Profile({ onBackToFeed }: ProfileProps) {
  const { usuario } = useAuth();
  const [activeTab, setActiveTab] = useState<'topics' | 'replies' | 'saved' | 'admin' | 'categories'>('topics');
  const [meusTopicos, setMeusTopicos] = useState<TopicProps[]>([]);
  const [topicosSalvos, setTopicosSalvos] = useState<TopicProps[]>([]);
  const [carregandoTopicos, setCarregandoTopicos] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Estados do Painel Administrativo de Cargos
  const [usuariosLista, setUsuariosLista] = useState<Usuario[]>([]);
  const [carregandoUsuarios, setCarregandoUsuarios] = useState(false);
  const [buscaUsuario, setBuscaUsuario] = useState('');
  const [processandoUsuarioId, setProcessandoUsuarioId] = useState<number | null>(null);
  const [feedbackCargo, setFeedbackCargo] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);

  const isModerador = Boolean(usuario && (usuario.role === 'MODERADOR' || usuario.role === 'ADMIN'));

  const nomeExibicao = usuario?.nome || 'Aluno Convidado';
  const cursoExibicao = usuario?.curso || 'Graduação UERJ';
  const campusExibicao = usuario?.campus?.trim();
  const bioExibicao = usuario?.bio?.trim();
  const matriculaExibicao = usuario?.matricula || 'Não informada';
  const primeiraLetra = nomeExibicao.trim().charAt(0).toUpperCase() || 'U';
  const fotoUrl = getImagemUrl(usuario?.fotoUrl);
  const bannerUrl = getImagemUrl(usuario?.bannerUrl);

  useEffect(() => {
    async function carregarTopicosPerfil() {
      if (!usuario) {
        setMeusTopicos([]);
        setTopicosSalvos([]);
        setCarregandoTopicos(false);
        return;
      }

      try {
        setCarregandoTopicos(true);
        const [todosTopicos, salvos] = await Promise.all([
          api.getTopicos(usuario.id),
          api.getTopicosSalvos(usuario.id)
        ]);

        const adaptar = (t: TopicoResponse): TopicProps => ({
          ...mapResponseToTopicProps(t),
          createdAt: new Date(t.dataCriacao).toLocaleDateString('pt-BR')
        });

        const criadosPorMim = todosTopicos.filter((t) => t.autorId === usuario.id).map(adaptar);

        setMeusTopicos(criadosPorMim);
        setTopicosSalvos(salvos.map(adaptar));
      } catch (error) {
        console.error('Erro ao carregar tópicos do perfil:', error);
      } finally {
        setCarregandoTopicos(false);
      }
    }

    carregarTopicosPerfil();
  }, [usuario]);

  // Carrega a lista de usuários cadastrados quando um moderador abre a aba de gestão
  useEffect(() => {
    async function carregarUsuariosAdmin() {
      if (!usuario || !isModerador || activeTab !== 'admin') return;

      try {
        setCarregandoUsuarios(true);
        setFeedbackCargo(null);
        const lista = await api.getUsuarios(usuario.id);
        setUsuariosLista(lista);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Erro ao carregar usuários.';
        setFeedbackCargo({ tipo: 'erro', texto: msg });
      } finally {
        setCarregandoUsuarios(false);
      }
    }

    carregarUsuariosAdmin();
  }, [usuario, isModerador, activeTab]);

  // Atualiza as listas do perfil imediatamente ao curtir, salvar, comentar ou editar um tópico
  useEffect(() => {
    const handleTopicoAlterado = (event: Event) => {
      const patch = (event as CustomEvent<TopicPatch>).detail;
      const atualizar = (t: TopicProps): TopicProps =>
        t.id === patch.id ? { ...t, ...patch } : t;

      const salvoAgora = meusTopicos.find((t) => t.id === patch.id);

      setMeusTopicos((prev) => prev.map(atualizar));
      setTopicosSalvos((prev) => {
        if (patch.saved === false) return prev.filter((t) => t.id !== patch.id);
        if (prev.some((t) => t.id === patch.id)) return prev.map(atualizar);
        return patch.saved && salvoAgora ? [atualizar(salvoAgora), ...prev] : prev;
      });
    };

    window.addEventListener(TOPIC_CHANGED_EVENT, handleTopicoAlterado);
    return () => window.removeEventListener(TOPIC_CHANGED_EVENT, handleTopicoAlterado);
  }, [meusTopicos]);

  const handleDeleteTopicFromProfile = (id: string) => {
    setMeusTopicos((prev) => prev.filter((t) => t.id !== id));
    setTopicosSalvos((prev) => prev.filter((t) => t.id !== id));
  };

  const handleAlterarCargo = async (alvo: Usuario, promover: boolean) => {
    if (!usuario) return;

    try {
      setProcessandoUsuarioId(alvo.id);
      setFeedbackCargo(null);

      const atualizado = promover
        ? await api.promoverParaModerador(alvo.id, usuario.id)
        : await api.revogarModerador(alvo.id, usuario.id);

      setUsuariosLista((prev) =>
        prev.map((u) => (u.id === atualizado.id ? atualizado : u))
      );

      setFeedbackCargo({
        tipo: 'sucesso',
        texto: promover
          ? `${atualizado.nome} agora é Moderador(a) do Connect UERJ.`
          : `Permissão de moderação removida de ${atualizado.nome}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao atualizar cargo do usuário.';
      setFeedbackCargo({ tipo: 'erro', texto: msg });
    } finally {
      setProcessandoUsuarioId(null);
    }
  };

  const termoBuscaUsuario = buscaUsuario.trim().toLowerCase();
  const usuariosFiltrados = usuariosLista.filter((u) => {
    if (!termoBuscaUsuario) return true;
    return (
      u.nome.toLowerCase().includes(termoBuscaUsuario) ||
      u.email.toLowerCase().includes(termoBuscaUsuario) ||
      u.matricula.toLowerCase().includes(termoBuscaUsuario) ||
      u.curso.toLowerCase().includes(termoBuscaUsuario)
    );
  });

  const totalModeradores = usuariosLista.filter(
    (u) => u.role === 'MODERADOR' || u.role === 'ADMIN'
  ).length;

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

            {/* Bio personalizada */}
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
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 dark:border-[#2F2F2F] pb-2 scrollbar-none">
        <button
          onClick={() => setActiveTab('topics')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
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
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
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
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'saved'
              ? 'bg-uerj-blue text-white shadow-sm dark:bg-yellow-400 dark:text-zinc-950'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-100 dark:bg-[#1E1E1E] dark:text-zinc-300 dark:hover:bg-[#27272a] dark:border-[#2F2F2F]'
          }`}
        >
          <Bookmark className="h-4 w-4" />
          <span>Salvos ({topicosSalvos.length})</span>
        </button>

        {isModerador && (
          <button
            onClick={() => setActiveTab('admin')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'admin'
                ? 'bg-uerj-blue text-white shadow-sm dark:bg-yellow-400 dark:text-zinc-950'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-100 dark:bg-[#1E1E1E] dark:text-zinc-300 dark:hover:bg-[#27272a] dark:border-[#2F2F2F]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Gerenciar Cargos</span>
          </button>
        )}
        {isModerador && (
          <button
            onClick={() => setActiveTab('categories')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              activeTab === 'categories'
                ? 'bg-uerj-blue text-white shadow-sm dark:bg-yellow-400 dark:text-zinc-950'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-100 dark:bg-[#1E1E1E] dark:text-zinc-300 dark:hover:bg-[#27272a] dark:border-[#2F2F2F]'
            }`}
          >
            <Tags className="h-4 w-4" />
            <span>Categorias</span>
          </button>
        )}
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

        {activeTab === 'categories' && isModerador && <CategoriasAdmin />}

        {activeTab === 'admin' && isModerador && (
          <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl border border-slate-100 dark:border-[#2F2F2F] p-6 space-y-5">
            {/* Cabeçalho do Painel */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-[#2F2F2F] pb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-uerj-blue dark:text-yellow-400" />
                  <span>Gerenciamento Administrativo de Usuários</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Promova alunos verificados a Moderadores para auxiliar na gestão de avisos, cardápio do RU e tópicos.
                </p>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-bold shrink-0">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                  Total: {usuariosLista.length}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-yellow-400/15 text-uerj-blue dark:text-yellow-400">
                  Moderadores: {totalModeradores}
                </span>
              </div>
            </div>

            {/* Feedback de Sucesso ou Erro */}
            {feedbackCargo && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-medium border ${
                  feedbackCargo.tipo === 'sucesso'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
                }`}
              >
                {feedbackCargo.texto}
              </div>
            )}

            {/* Barra de Busca de Usuários */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                value={buscaUsuario}
                onChange={(e) => setBuscaUsuario(e.target.value)}
                placeholder="Buscar por nome, matrícula, e-mail ou curso..."
                className="w-full rounded-xl bg-slate-50 dark:bg-[#242424] border border-slate-200 dark:border-zinc-700 pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400 transition-all"
              />
            </div>

            {/* Lista de Usuários */}
            {carregandoUsuarios ? (
              <div className="flex items-center justify-center py-8 text-slate-500 dark:text-zinc-400 gap-2 text-xs">
                <Loader2 className="h-4 w-4 animate-spin text-uerj-blue dark:text-yellow-400" />
                <span>Carregando usuários cadastrados...</span>
              </div>
            ) : usuariosFiltrados.length > 0 ? (
              <div className="divide-y divide-slate-100 dark:divide-[#2F2F2F]">
                {usuariosFiltrados.map((item) => {
                  const ehMod = item.role === 'MODERADOR' || item.role === 'ADMIN';
                  const ehProprioUsuario = item.id === usuario?.id;
                  const avatarItem = getImagemUrl(item.fotoUrl);
                  const inicialItem = item.nome.trim().charAt(0).toUpperCase() || 'U';

                  return (
                    <div
                      key={item.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-uerj-blue dark:bg-zinc-800 text-white dark:text-yellow-400 font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
                          {avatarItem ? (
                            <img src={avatarItem} alt={item.nome} className="w-full h-full object-cover" />
                          ) : (
                            inicialItem
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-zinc-100 truncate">
                              {item.nome}
                            </span>

                            {ehMod ? (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-uerj-blue text-white dark:bg-yellow-400/20 dark:text-yellow-400">
                                MODERADOR
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                                ALUNO
                              </span>
                            )}

                            {ehProprioUsuario && (
                              <span className="text-[10px] font-semibold text-slate-400 dark:text-zinc-500">
                                (Você)
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                            {item.curso} • Matrícula: {item.matricula} • {item.email}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 self-end sm:self-center">
                        {ehProprioUsuario ? (
                          <span className="text-[11px] font-semibold text-slate-400 dark:text-zinc-500 px-3 py-1.5">
                            Sessão atual
                          </span>
                        ) : ehMod ? (
                          <button
                            type="button"
                            disabled={processandoUsuarioId === item.id}
                            onClick={() => handleAlterarCargo(item, false)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {processandoUsuarioId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <UserMinus className="h-3.5 w-3.5" />
                            )}
                            <span>Remover Moderação</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={processandoUsuarioId === item.id}
                            onClick={() => handleAlterarCargo(item, true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-uerj-blue hover:bg-uerj-blue-dark dark:bg-yellow-400 dark:hover:bg-yellow-300 text-white dark:text-zinc-950 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            {processandoUsuarioId === item.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5" />
                            )}
                            <span>Promover a Moderador</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-slate-500 dark:text-zinc-400">
                Nenhum usuário encontrado para "{buscaUsuario.trim()}".
              </div>
            )}
          </div>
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