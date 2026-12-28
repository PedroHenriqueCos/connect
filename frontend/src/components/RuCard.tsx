import { useEffect, useState } from 'react';
import { MapPin, Utensils } from 'lucide-react';
import type { DayMenuData } from '../services/api';
import { getCardapioDoDia, getMomentoRu } from '../services/ru';

interface RuCardProps {
  // Nulo enquanto o cardápio não é carregado
  cardapio: DayMenuData[] | null;
  erro: boolean;
  onOpen: () => void;
}

// Cartão lateral com a refeição atual (ou a próxima) do dia
export function RuCard({ cardapio, erro, onOpen }: RuCardProps) {
  const [momento, setMomento] = useState(() => getMomentoRu());

  // Acompanha a virada de horário (almoço, jantar, aberto, fechado) com a página aberta
  useEffect(() => {
    const intervalo = setInterval(() => setMomento(getMomentoRu()), 60_000);
    return () => clearInterval(intervalo);
  }, []);

  const hoje = cardapio ? getCardapioDoDia(cardapio, momento) : undefined;
  const refeicao = hoje?.[momento.refeicao];

  let aviso = '';
  if (momento.ordemDia === null) {
    aviso = 'Hoje não há cardápio: o RU funciona de segunda a sexta-feira.';
  } else if (!refeicao) {
    if (erro) aviso = 'Não foi possível carregar o cardápio.';
    else aviso = cardapio ? 'Nenhum cardápio cadastrado para hoje.' : 'Carregando cardápio...';
  }

  return (
    <div className="bg-gradient-to-br from-uerj-blue to-uerj-blue-dark text-white rounded-2xl p-5 shadow-sm border border-blue-900/20 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5 text-uerj-yellow font-bold text-sm">
          <Utensils className="h-4 w-4" />
          <h3 className="text-white">RU • UERJ Zona Oeste</h3>
        </div>
        <span className="text-[10px] font-bold text-blue-200 flex items-center gap-0.5">
          <MapPin className="h-3 w-3 text-uerj-yellow" /> Campo Grande
        </span>
      </div>
      <div className="text-xs space-y-2 text-blue-100 bg-white/10 p-3 rounded-xl border border-white/15">
        {aviso || !refeicao ? (
          <p>{aviso}</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-white">
                {momento.refeicao === 'lunch' ? 'Almoço de Hoje:' : 'Jantar de Hoje:'}
              </p>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                  momento.aberto ? 'text-emerald-300 bg-emerald-500/20' : 'text-blue-100 bg-white/10'
                }`}
              >
                {momento.aberto ? 'Aberto' : 'Fechado'}
              </span>
            </div>
            <p className="break-words">{refeicao.mainDish}</p>
            <p className="break-words">
              <span className="font-semibold text-white">Vegetariano:</span> {refeicao.veganOption}
            </p>
          </>
        )}
      </div>
      <button
        onClick={onOpen}
        className="w-full text-center text-xs font-bold text-uerj-yellow hover:text-amber-300 py-1 cursor-pointer transition-colors"
      >
        Ver cardápio completo da semana →
      </button>
    </div>
  );
}
