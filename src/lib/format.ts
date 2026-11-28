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
