import type { DayMenuData } from './api';

export type TipoRefeicao = 'lunch' | 'dinner';

// Horários de funcionamento, em minutos desde a meia-noite (11h às 14h e 17h às 20h)
const ALMOCO = { inicio: 11 * 60, fim: 14 * 60 };
const JANTAR = { inicio: 17 * 60, fim: 20 * 60 };
const DIAS_UTEIS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export interface MomentoRu {
  // 1 (segunda) a 5 (sexta), como no cadastro do cardápio; nulo no fim de semana
  ordemDia: number | null;
  // Refeição em andamento ou a próxima: o almoço vale até o fim do horário dele
  refeicao: TipoRefeicao;
  aberto: boolean;
}

// Calcula o dia e a refeição pelo horário de Brasília, seja qual for o fuso do aparelho
export function getMomentoRu(agora: Date = new Date()): MomentoRu {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(agora);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';

  const indice = DIAS_UTEIS.indexOf(parte('weekday'));
  const ordemDia = indice >= 0 ? indice + 1 : null;
  const minutos = Number(parte('hour')) * 60 + Number(parte('minute'));
  const dentro = (h: { inicio: number; fim: number }) => minutos >= h.inicio && minutos < h.fim;

  return {
    ordemDia,
    refeicao: minutos < ALMOCO.fim ? 'lunch' : 'dinner',
    aberto: ordemDia !== null && (dentro(ALMOCO) || dentro(JANTAR)),
  };
}

export function getCardapioDoDia(semana: DayMenuData[], momento: MomentoRu): DayMenuData | undefined {
  return semana.find((dia) => dia.order === momento.ordemDia);
}

export function formatarAtualizacao(data: string | null): string {
  if (!data) return 'sem data de atualização registrada';

  const valor = new Date(data);
  const hora = valor.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `em ${valor.toLocaleDateString('pt-BR')} às ${hora}`;
}
