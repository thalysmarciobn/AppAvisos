import * as Notifications from 'expo-notifications';
import Storage from 'expo-sqlite/kv-store';

import { formatTime } from './format';
import { repo } from './repo';
import type { Item } from './types';

/**
 * Keeps one local "prazo vencendo" notification scheduled per pending aviso with a deadline.
 * Every phone does this for every aviso, so whoever is responsible hears about it, and the
 * schedule follows edits, completions and deletions made on any phone.
 */

export const CHANNEL_ID = 'novidades';
const KEY = 'deadlines.v1';

/** itemId → what was scheduled for it. */
type Scheduled = Record<string, { notificationId: string; dueAt: number; title: string }>;

const read = (): Scheduled => {
  try {
    return JSON.parse(Storage.getItemSync(KEY) ?? '{}') as Scheduled;
  } catch {
    return {};
  }
};

let running: Promise<void> | null = null;
let again = false;

async function reconcile(items: Item[]) {
  const scheduled = read();
  const now = Date.now();
  const wanted = new Map(
    items
      .filter((i) => i.kind === 'aviso' && !i.deleted && !i.done && i.dueAt != null && i.dueAt > now)
      .map((i) => [i.id, i]),
  );

  for (const [id, s] of Object.entries(scheduled)) {
    const item = wanted.get(id);
    if (item && item.dueAt === s.dueAt && (item.title || 'Aviso') === s.title) continue;
    await Notifications.cancelScheduledNotificationAsync(s.notificationId).catch(() => {});
    delete scheduled[id];
  }

  for (const item of wanted.values()) {
    if (scheduled[item.id]) continue;
    const title = item.title || 'Aviso';
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: '⏰ Prazo vencendo',
        body: `${title} — vence agora (${formatTime(new Date(item.dueAt!))})`,
        data: { itemId: item.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(item.dueAt!),
        channelId: CHANNEL_ID,
      },
    });
    scheduled[item.id] = { notificationId, dueAt: item.dueAt!, title };
  }

  Storage.setItemSync(KEY, JSON.stringify(scheduled));
}

/** Re-runs the reconciliation whenever the items change; runs never overlap. */
function run() {
  if (running) {
    again = true;
    return;
  }
  running = reconcile(repo.getSnapshot().items)
    .catch((e) => console.warn('Falha ao agendar prazos', e))
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        run();
      }
    });
}

export function watchDeadlines() {
  run();
  return repo.subscribe(run);
}
