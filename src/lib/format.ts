import type { Repeat } from './types';

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const pad = (n: number) => String(n).padStart(2, '0');

export function formatTime(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDate(d: Date): string {
  const now = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (sameDay(d, now)) return 'Hoje';
  if (sameDay(d, tomorrow)) return 'Amanhã';
  const year = d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : '';
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}

export function formatReminder(ts: number, repeat: Repeat): string {
  const d = new Date(ts);
  if (repeat === 'daily') return `Todo dia às ${formatTime(d)}`;
  if (repeat === 'weekly') return `Toda ${WEEKDAYS[d.getDay()]} às ${formatTime(d)}`;
  return `${formatDate(d)} às ${formatTime(d)}`;
}

export const REPEAT_LABELS: Record<Repeat, string> = {
  none: 'Não repetir',
  daily: 'Todo dia',
  weekly: 'Toda semana',
};

const WEEKDAYS_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MONTHS_LONG = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** e.g. "SÁBADO · 28 DE NOVEMBRO" */
export function formatHeaderDate(d: Date): string {
  return `${WEEKDAYS_LONG[d.getDay()]} · ${d.getDate()} de ${MONTHS_LONG[d.getMonth()]}`.toUpperCase();
}

export function greeting(d: Date): string {
  const h = d.getHours();
  if (h < 5) return 'Boa noite';
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

/** e.g. "em 2h 15min", "em 3 dias" */
export function formatCountdown(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 1) return 'agora';
  if (min < 60) return `em ${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `em ${h}h ${min % 60}min`;
  const days = Math.round(h / 24);
  return `em ${days} ${days === 1 ? 'dia' : 'dias'}`;
}

/** Next time an aviso fires after `now`, taking repetition into account. */
export function nextOccurrence(remindAt: number, repeat: Repeat, now: number): number | null {
  if (repeat === 'none') return remindAt > now ? remindAt : null;
  if (remindAt > now) return remindAt;
  const stepDays = repeat === 'daily' ? 1 : 7;
  const d = new Date(remindAt);
  const n = new Date(now);
  // Same wall-clock time, moved forward one step at a time (DST-safe via setDate).
  d.setFullYear(n.getFullYear(), n.getMonth(), n.getDate());
  if (repeat === 'weekly') d.setDate(d.getDate() + ((new Date(remindAt).getDay() - d.getDay() + 7) % 7));
  while (d.getTime() <= now) d.setDate(d.getDate() + stepDays);
  return d.getTime();
}
