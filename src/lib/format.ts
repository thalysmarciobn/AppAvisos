const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const pad = (n: number) => String(n).padStart(2, '0');

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const formatTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "Hoje", "Amanhã", "Ontem" or "sáb, 21 nov". */
export function formatDay(ts: number): string {
  const d = new Date(ts);
  const days = Math.round((startOfDay(d) - startOfDay(new Date())) / 86_400_000);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Amanhã';
  if (days === -1) return 'Ontem';
  const year = d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '';
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}${year}`;
}

/** e.g. "Hoje, 09:12", "Ontem, 18:40", "sáb, 21 nov, 10:00" */
export function formatStamp(ts: number): string {
  return `${formatDay(ts)}, ${formatTime(new Date(ts))}`;
}

/** e.g. "há 5 min", "há 3 h", "há 2 dias" */
export function formatAgo(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const days = Math.round(h / 24);
  return `há ${days} ${days === 1 ? 'dia' : 'dias'}`;
}
