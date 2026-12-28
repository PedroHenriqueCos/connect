import { useState, useEffect } from 'react';
import mascoteModImg from '../assets/mascote_mod.png';
import { 
  X, 
  Utensils, 
  Leaf, 
  ThumbsUp, 
  Clock, 
  CheckCircle2, 
  DollarSign, 
  Edit3, 
  ShieldCheck,
  ShieldAlert,
  MapPin,
  Loader2
} from 'lucide-react';
import { api, mensagemDeErro, type DayMenuData, type RefeicaoData } from '../services/api';
import { formatarAtualizacao, getCardapioDoDia, getMomentoRu } from '../services/ru';
import { useAuth } from '../context/AuthContext';

interface RuMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  userRole?: 'student' | 'moderator' | 'admin';
  // Avisa quem abriu a janela sempre que o cardápio é carregado ou alterado
  onMenuChange?: (semana: DayMenuData[]) => void;
}

const CAMPOS_REFEICAO: { campo: keyof RefeicaoData; rotulo: string; largo?: boolean }[] = [
  { campo: 'mainDish', rotulo: 'Prato Principal Regular:', largo: true },
  { campo: 'veganOption', rotulo: 'Opção Vegetariana / Vegana:', largo: true },
  { campo: 'garnish', rotulo: 'Guarnição:' },
  { campo: 'sideDishes', rotulo: 'Acompanhamentos:' },
  { campo: 'salad', rotulo: 'Salada:' },
  { campo: 'dessert', rotulo: 'Sobremesa:' },
];

export function RuMenuModal({ isOpen, onClose, userRole, onMenuChange }: RuMenuModalProps) {
  const { usuario } = useAuth();
  const [menuList, setMenuList] = useState<DayMenuData[]>([]);
  const [loading, setLoading] = useState(true);
  // Nulo quando nenhum dia está aberto (fim de semana)
  const [selectedDayId, setSelectedDayId] = useState<number | null>(null);
  const [selectedMealType, setSelectedMealType] = useState<'lunch' | 'dinner'>('lunch');
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Cópia da refeição em edição
  const [editForm, setEditForm] = useState<RefeicaoData | null>(null);

  // Controlo de confirmações por ID de dia guardado no localStorage
  const [confirmedDays, setConfirmedDays] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('@connect:confirmed_ru_days') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (!isOpen) return;

    async function carregarCardapio() {
      try {
        setLoading(true);
        setErro(null);
        setIsEditing(false);
        const data = await api.getCardapioSemana();
        setMenuList(data);
        onMenuChange?.(data);

        // Abre no dia e na refeição atuais
        const momento = getMomentoRu();
        setSelectedDayId(getCardapioDoDia(data, momento)?.id ?? null);
        setSelectedMealType(momento.refeicao);
      } catch (err) {
        console.error('Erro ao carregar cardápio do RU:', err);
        setErro(mensagemDeErro(err));
      } finally {
        setLoading(false);
      }
    }

    carregarCardapio();
  }, [isOpen, onMenuChange]);

  if (!isOpen) return null;

  const { ordemDia: ordemHoje, aberto } = getMomentoRu();
  const currentDay = menuList.find((item) => item.id === selectedDayId);
  const activeMeal = currentDay 
    ? (selectedMealType === 'lunch' ? currentDay.lunch : currentDay.dinner) 
    : null;

  // Moderação concedida se a role do usuário no backend for MODERADOR ou ADMIN, ou passada via prop
  const isModerator = usuario?.role === 'MODERADOR' || usuario?.role === 'ADMIN' || userRole === 'moderator' || userRole === 'admin';
  const hasConfirmedCurrentDay = currentDay ? confirmedDays.includes(currentDay.id) : false;

  const aplicarAtualizacao = (atualizado: DayMenuData) => {
    const semana = menuList.map(item => item.id === atualizado.id ? atualizado : item);
    setMenuList(semana);
    onMenuChange?.(semana);
  };

  const handleConfirmMenu = async () => {
    if (!currentDay || hasConfirmedCurrentDay) return;

    try {
      setErro(null);
      const atualizado = await api.confirmarCardapio(currentDay.id);
      aplicarAtualizacao(atualizado);
      
      const novosConfirmados = [...confirmedDays, currentDay.id];
      setConfirmedDays(novosConfirmados);
      localStorage.setItem('@connect:confirmed_ru_days', JSON.stringify(novosConfirmados));
    } catch (err) {
      console.error(err);
      setErro('Não foi possível registrar a confirmação.');
    }
  };

  const handleOpenEdit = () => {
    if (!activeMeal) return;
    setEditForm({ ...activeMeal });
    setErro(null);
    setIsEditing(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentDay || !editForm || !usuario) return;

    try {
      setSavingEdit(true);
      setErro(null);

      const atualizado = await api.atualizarRefeicao(currentDay.id, usuario.id, {
        ...editForm,
        mealType: selectedMealType
      });

      aplicarAtualizacao(atualizado);
      setIsEditing(false);
    } catch (err) {
      console.error(err);
      setErro(mensagemDeErro(err));
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#1E1E1E] w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 dark:border-[#2F2F2F] overflow-hidden my-8 transition-colors">
        
        {/* Cabeçalho */}
        <div className="bg-gradient-to-r from-uerj-blue to-uerj-blue-dark dark:from-[#18181b] dark:to-[#121212] p-6 text-white relative border-b border-transparent dark:border-[#27272a]">
          <button
            onClick={onClose}
            className="absolute right-4 top-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/10 dark:bg-zinc-800/80 flex items-center justify-center border border-white/20 dark:border-zinc-700">
              <Utensils className="h-6 w-6 text-uerj-yellow" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">Restaurante Universitário</h2>
                <span
                  className={`border text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                    aberto
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                      : 'bg-white/10 text-blue-100 border-white/20 dark:text-zinc-300'
                  }`}
                >
                  {aberto ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                  {aberto ? 'Aberto agora' : 'Fechado agora'}
                </span>
              </div>
              <p className="text-xs text-blue-200 dark:text-zinc-400 mt-0.5 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-uerj-yellow" />
                Campus Zona Oeste (UERJ-ZO) • Campo Grande
              </p>
            </div>
          </div>

          {/* Abas dos Dias da Semana */}
          {menuList.length > 0 && (
            <div className="flex items-center gap-2 mt-6 overflow-x-auto pb-1">
              {menuList.map((item) => {
                const isSelected = selectedDayId === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedDayId(item.id);
                      setErro(null);
                      setIsEditing(false);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-uerj-yellow text-uerj-blue-dark dark:bg-yellow-400 dark:text-zinc-950 shadow-md scale-105'
                        : 'bg-white/10 hover:bg-white/20 dark:bg-zinc-800/60 dark:hover:bg-zinc-800 text-white'
                    }`}
                  >
                    {item.day.split('-')[0]}{item.order === ordemHoje && ' (hoje)'}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {erro && (
          <div
            role="alert"
            className="mx-6 my-4 rounded-xl px-4 py-3 text-xs font-medium border bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300"
          >
            {erro}
          </div>
        )}

        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-2 text-slate-400 dark:text-zinc-500">
            <Loader2 className="h-6 w-6 animate-spin text-uerj-blue dark:text-yellow-400" />
            <span className="text-xs">A carregar o cardápio da semana...</span>
          </div>
        ) : !currentDay || !activeMeal ? (
          <div className="p-12 text-center text-xs text-slate-500 dark:text-zinc-400">
            {menuList.length === 0
              ? 'Nenhum cardápio disponível no momento.'
              : ordemHoje === null
                ? 'Hoje não há cardápio: o RU funciona de segunda a sexta-feira. Escolha um dia acima para consultar a semana.'
                : 'Nenhum cardápio cadastrado para hoje. Escolha um dia acima para consultar a semana.'}
          </div>
        ) : (
          <>
            {/* Faixa de Auditoria */}
            <div className="bg-slate-50 dark:bg-[#18181b] px-6 py-3 border-b border-slate-100 dark:border-[#2F2F2F] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                <img src={mascoteModImg} alt="Moderação" className="w-5 h-5 object-contain" />
                <span>
                  Atualizado por <strong className="text-slate-800 dark:text-zinc-100">{currentDay.lastUpdatedBy}</strong> ({formatarAtualizacao(currentDay.lastUpdatedAt)})
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleConfirmMenu}
                  disabled={hasConfirmedCurrentDay}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold text-[11px] transition-all cursor-pointer ${
                    hasConfirmedCurrentDay
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-xs dark:bg-[#242424] dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-[#2a2a2a]'
                  }`}
                >
                  <ThumbsUp className="h-3 w-3" />
                  <span>{hasConfirmedCurrentDay ? 'Confirmado por si!' : `Confirmar Cardápio (${currentDay.confirmations})`}</span>
                </button>

                {isModerator && (
                  <button
                    onClick={handleOpenEdit}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-uerj-blue bg-blue-50 border border-blue-200 hover:bg-blue-100 dark:text-yellow-400 dark:bg-yellow-400/10 dark:border-yellow-400/30 dark:hover:bg-yellow-400/20 font-bold text-[11px] transition-colors cursor-pointer"
                    title="Apenas Moderadores"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>Editar (Mod)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Corpo do Cardápio */}
            <div className="p-6 space-y-6">
              
              {/* Seletor Almoço / Jantar & Fila */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-[#2F2F2F] pb-4">
                <div className="flex items-center gap-2 bg-slate-100 dark:bg-[#242424] p-1 rounded-xl w-fit">
                  <button
                    onClick={() => {
                      setSelectedMealType('lunch');
                      setIsEditing(false);
                    }}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      selectedMealType === 'lunch'
                        ? 'bg-white text-uerj-blue shadow-sm dark:bg-[#2f2f2f] dark:text-yellow-400'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    ☀️ Almoço (11h às 14h)
                  </button>
                  <button
                    onClick={() => {
                      setSelectedMealType('dinner');
                      setIsEditing(false);
                    }}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      selectedMealType === 'dinner'
                        ? 'bg-white text-uerj-blue shadow-sm dark:bg-[#2f2f2f] dark:text-yellow-400'
                        : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    🌙 Jantar (17h às 20h)
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 dark:text-zinc-400 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> Fila estimada:
                  </span>
                  <span className="font-bold text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400 border border-transparent dark:border-amber-500/20 px-2 py-0.5 rounded-md">
                    {currentDay.queueStatus}
                  </span>
                </div>
              </div>

              {/* Modo de Edição */}
              {isEditing && editForm ? (
                <form onSubmit={handleSaveEdit} className="bg-slate-50 dark:bg-[#242424] p-5 rounded-2xl border border-blue-200 dark:border-zinc-700 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-uerj-blue dark:text-yellow-400 flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4" />
                      Painel do Moderador • Atualizar {selectedMealType === 'lunch' ? 'Almoço' : 'Jantar'} (UERJ-ZO)
                    </h4>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="text-xs text-slate-400 hover:text-slate-600 dark:text-zinc-400 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {CAMPOS_REFEICAO.map(({ campo, rotulo, largo }) => (
                      <div key={campo} className={largo ? 'sm:col-span-2' : undefined}>
                        <label
                          htmlFor={`ru-${campo}`}
                          className={`block text-[11px] font-bold mb-1 ${
                            campo === 'veganOption'
                              ? 'text-emerald-800 dark:text-emerald-400'
                              : 'text-slate-700 dark:text-zinc-200'
                          }`}
                        >
                          {rotulo}
                        </label>
                        <input
                          id={`ru-${campo}`}
                          type="text"
                          value={editForm[campo]}
                          onChange={(e) => setEditForm({ ...editForm, [campo]: e.target.value })}
                          maxLength={255}
                          className="w-full bg-white dark:bg-[#1E1E1E] border border-slate-300 dark:border-zinc-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-uerj-blue dark:focus:ring-yellow-400"
                          required
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="w-full bg-uerj-blue hover:bg-uerj-blue-dark dark:bg-yellow-400 dark:hover:bg-yellow-300 dark:text-zinc-950 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Salvar Alterações no RU Campo Grande</span>
                  </button>
                </form>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Prato Principal Regular */}
                  <div className="bg-slate-50 dark:bg-[#242424] p-4 rounded-2xl border border-slate-100 dark:border-zinc-700/60 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-uerj-blue dark:text-yellow-400">
                      Prato Principal
                    </span>
                    <p className="text-xs font-bold text-slate-800 dark:text-zinc-100 leading-snug">
                      {activeMeal.mainDish}
                    </p>
                  </div>

                  {/* Opção Vegetariana / Vegana */}
                  <div className="bg-emerald-50/60 dark:bg-emerald-950/20 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-900/40 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <Leaf className="h-3 w-3 text-emerald-600 dark:text-emerald-400" /> Opção Vegana / Vegetariana
                    </span>
                    <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200 leading-snug">
                      {activeMeal.veganOption}
                    </p>
                  </div>

                  {/* Guarnição */}
                  <div className="bg-slate-50 dark:bg-[#242424] p-4 rounded-2xl border border-slate-100 dark:border-zinc-700/60 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Guarnição
                    </span>
                    <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      {activeMeal.garnish}
                    </p>
                  </div>

                  {/* Acompanhamentos Base */}
                  <div className="bg-slate-50 dark:bg-[#242424] p-4 rounded-2xl border border-slate-100 dark:border-zinc-700/60 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Acompanhamentos
                    </span>
                    <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      {activeMeal.sideDishes}
                    </p>
                  </div>

                  {/* Salada */}
                  <div className="bg-slate-50 dark:bg-[#242424] p-4 rounded-2xl border border-slate-100 dark:border-zinc-700/60 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Salada Fresca
                    </span>
                    <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      {activeMeal.salad}
                    </p>
                  </div>

                  {/* Sobremesa */}
                  <div className="bg-slate-50 dark:bg-[#242424] p-4 rounded-2xl border border-slate-100 dark:border-zinc-700/60 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      Sobremesa
                    </span>
                    <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      {activeMeal.dessert}
                    </p>
                  </div>
                </div>
              )}

              {/* Informação Institucional */}
              <div className="bg-blue-50/70 dark:bg-blue-950/20 p-4 rounded-2xl border border-blue-100 dark:border-blue-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-uerj-blue dark:text-blue-300">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-uerj-blue dark:text-yellow-400 font-bold shrink-0" />
                  <span><strong>Estudantes:</strong> R$ 2,00 (Almoço ou Jantar)</span>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-blue-700 dark:text-zinc-400">
                  <ShieldCheck className="h-4 w-4 text-uerj-blue dark:text-yellow-400" />
                  <span>Restaurante Universitário • UERJ Zona Oeste</span>
                </div>
              </div>

            </div>
          </>
        )}

        {/* Rodapé */}
        <div className="bg-slate-50 dark:bg-[#18181b] px-6 py-4 border-t border-slate-100 dark:border-[#2F2F2F] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
}