import type { Document } from 'bson';
import Storage from 'expo-sqlite/kv-store';

import { MONGO } from './config';
import { getIdentity } from './identity';
import { getClient } from './remote';
import type { Author, Item, ItemDraft } from './types';

/** Something another phone did that this one should hear about. */
export type RemoteEvent = { type: 'created' | 'completed'; item: Item };

const DATE_FIELDS = new Set(['createdAt', 'updatedAt', 'dueAt', 'doneAt']);

/**
 * Local-first store shared by the UI and the background task.
 * Every change is saved on the phone right away and queued in an outbox; `sync()` pushes the
 * outbox to Atlas and pulls what other phones changed, ordered by the server's clock.
 */

const KEYS = {
  items: 'items.v2',
  outbox: 'outbox.v1',
  cursor: 'sync.cursor.v1',
  legacy: 'items.v1',
};
const COLLECTION = 'items';
/** Re-read a few seconds back so writes that commit slightly out of order are not missed. */
const OVERLAP_MS = 10_000;

export type SyncStatus = 'idle' | 'syncing' | 'offline';

type State = {
  items: Item[];
  /** id → updatedAt of the local version still waiting to be pushed. */
  outbox: Record<string, number>;
  cursor: number;
  status: SyncStatus;
};

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = Storage.getItemSync(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const state: State = {
  items: read<Item[]>(KEYS.items, []),
  outbox: read<Record<string, number>>(KEYS.outbox, {}),
  cursor: read<number>(KEYS.cursor, 0),
  status: 'idle',
};

const listeners = new Set<() => void>();
let snapshot = { items: state.items, status: state.status };

function emit() {
  snapshot = { items: state.items, status: state.status };
  listeners.forEach((l) => l());
}

function persist() {
  Storage.setItemSync(KEYS.items, JSON.stringify(state.items));
  Storage.setItemSync(KEYS.outbox, JSON.stringify(state.outbox));
  Storage.setItemSync(KEYS.cursor, JSON.stringify(state.cursor));
}

function setStatus(status: SyncStatus) {
  if (state.status === status) return;
  state.status = status;
  emit();
}

/** Notes created before sync existed belong to this phone; queue them for upload. */
export function migrateLegacy(me: Author) {
  const legacy = read<Omit<Item, 'author'>[]>(KEYS.legacy, []);
  if (!legacy.length) return;
  const known = new Set(state.items.map((i) => i.id));
  for (const old of legacy) {
    if (known.has(old.id)) continue;
    const item: Item = { ...old, author: me };
    state.items.push(item);
    state.outbox[item.id] = item.updatedAt;
  }
  persist();
  Storage.removeItemSync(KEYS.legacy);
  emit();
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

function write(item: Item) {
  const i = state.items.findIndex((x) => x.id === item.id);
  state.items = i >= 0 ? state.items.map((x, k) => (k === i ? item : x)) : [item, ...state.items];
  state.outbox = { ...state.outbox, [item.id]: item.updatedAt };
  persist();
  emit();
  void sync();
}

/** Applies a change to an existing item on behalf of this phone. */
function change(id: string, patch: (item: Item, me: Author) => Partial<Item>) {
  const me = getIdentity();
  const existing = state.items.find((i) => i.id === id);
  if (!me || !existing || existing.deleted) return;
  write({
    ...existing,
    ...patch(existing, me),
    updatedAt: Date.now(),
    editor: existing.author.deviceId === me.deviceId ? existing.editor : me,
  });
}

export const repo = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => snapshot,

  /**
   * Creates (no id) or updates an item. Returns null when the item was deleted meanwhile
   * (e.g. by another phone), so an open editor can't bring it back as a duplicate.
   */
  save(id: string | undefined, draft: ItemDraft): Item | null {
    const me = getIdentity();
    if (!me) throw new Error('Identidade não definida');
    const now = Date.now();
    const existing = id ? state.items.find((i) => i.id === id) : undefined;
    if (id && (!existing || existing.deleted)) return null;
    // Notas carry no deadline or completion; switching an aviso to nota drops them.
    const avisoFields: Partial<Item> =
      draft.kind === 'aviso' ? {} : { dueAt: null, done: false, doneAt: null, doneBy: null };
    const item: Item = existing
      ? {
          ...existing,
          ...draft,
          ...avisoFields,
          updatedAt: now,
          editor: existing.author.deviceId === me.deviceId ? existing.editor : me,
        }
      : { ...draft, ...avisoFields, id: newId(), createdAt: now, updatedAt: now, author: me };
    write(item);
    return item;
  },

  setDone(id: string, done: boolean) {
    change(id, (_, me) =>
      done ? { done, doneAt: Date.now(), doneBy: me } : { done, doneAt: null, doneBy: null },
    );
  },

  setPinned(id: string, pinned: boolean) {
    change(id, () => ({ pinned }));
  },

  remove(id: string) {
    const existing = state.items.find((i) => i.id === id);
    if (existing) write({ ...existing, deleted: true, updatedAt: Date.now() });
  },
};

const toDoc = (item: Item): Document => {
  // $literal keeps user text such as "$100" from being read as a field path inside the pipeline.
  const fields: Document = {};
  for (const [k, v] of Object.entries(item)) {
    if (k === 'id' || v === undefined) continue;
    fields[k] = { $literal: DATE_FIELDS.has(k) && typeof v === 'number' ? new Date(v) : v };
  }
  return { ...fields, deleted: { $literal: !!item.deleted }, serverAt: '$$NOW' };
};

const ms = (v: unknown) => (v == null ? null : new Date(v as Date).getTime());

const UNKNOWN_AUTHOR: Author = { deviceId: '?', name: 'Desconhecido', model: '' };

/** Documents come from a shared database any phone writes to, so every field gets a safe default. */
const fromDoc = (doc: Document): Item & { serverAt: number } => ({
  id: String(doc._id),
  kind: doc.kind === 'aviso' ? 'aviso' : 'nota',
  title: String(doc.title ?? ''),
  body: String(doc.body ?? ''),
  color: doc.color ?? 'default',
  pinned: !!doc.pinned,
  createdAt: ms(doc.createdAt) ?? 0,
  updatedAt: ms(doc.updatedAt) ?? ms(doc.createdAt) ?? 0,
  author: typeof doc.author?.name === 'string' ? doc.author : UNKNOWN_AUTHOR,
  editor: doc.editor ?? undefined,
  deleted: !!doc.deleted,
  dueAt: ms(doc.dueAt),
  done: !!doc.done,
  doneAt: ms(doc.doneAt),
  doneBy: doc.doneBy ?? null,
  serverAt: ms(doc.serverAt) ?? 0,
});

let running: Promise<RemoteEvent[]> | null = null;

/**
 * Pushes local changes and pulls remote ones. Resolves with what other phones did since the
 * last sync (new items, avisos completed), used for notifications. Concurrent calls share one run.
 */
export function sync(): Promise<RemoteEvent[]> {
  running ??= doSync().finally(() => {
    running = null;
  });
  return running;
}

async function doSync(): Promise<RemoteEvent[]> {
  if (!MONGO.password) {
    setStatus('offline');
    return [];
  }
  const pending = Object.entries(state.outbox);
  // "Sincronizando" only while this phone has something to send; silent pulls don't flicker the badge.
  if (pending.length) setStatus('syncing');
  try {
    const client = getClient();

    const toPush = pending.map(([id]) => state.items.find((i) => i.id === id)).filter((i): i is Item => !!i);
    let changed = false;
    if (toPush.length) {
      const res = await client.command(MONGO.db, {
        update: COLLECTION,
        updates: toPush.map((item) => ({ q: { _id: item.id }, u: [{ $set: toDoc(item) }], upsert: true })),
        ordered: false,
      });
      // Unordered writes report per-document failures without failing the command; keep those queued.
      const failed = new Set(
        ((res.writeErrors as { index: number }[] | undefined) ?? []).map((w) => toPush[w.index]?.id),
      );
      // Only clear entries that pushed fine and were not edited again while the push was in flight.
      const outbox = { ...state.outbox };
      for (const [id, version] of pending) if (!failed.has(id) && outbox[id] === version) delete outbox[id];
      state.outbox = outbox;
      changed = true;
    }

    const docs = await client.find(
      MONGO.db,
      COLLECTION,
      { serverAt: { $gt: new Date(Math.max(0, state.cursor - OVERLAP_MS)) } },
      { sort: { serverAt: 1 } },
    );

    const me = getIdentity()?.deviceId;
    // The very first pull brings everything that already exists: that is history, not news.
    const firstSync = state.cursor === 0;
    const byId = new Map(state.items.map((i) => [i.id, i]));
    const events: RemoteEvent[] = [];
    let cursor = state.cursor;
    for (const doc of docs) {
      const { serverAt, ...remote } = fromDoc(doc);
      cursor = Math.max(cursor, serverAt);
      if (state.outbox[remote.id]) continue; // local edit still pending wins until pushed
      const local = byId.get(remote.id);
      if (local && local.updatedAt === remote.updatedAt && !!local.deleted === remote.deleted) continue;
      changed = true;
      if (!remote.deleted && !firstSync) {
        if (!local && remote.author?.deviceId !== me) events.push({ type: 'created', item: remote });
        else if (local && !local.done && remote.done && remote.doneBy?.deviceId !== me)
          events.push({ type: 'completed', item: remote });
      }
      byId.set(remote.id, remote);
    }

    state.cursor = cursor;
    if (changed) {
      state.items = [...byId.values()];
      persist();
      emit();
    } else {
      Storage.setItemSync(KEYS.cursor, JSON.stringify(state.cursor));
    }
    setStatus('idle');
    return events;
  } catch (e) {
    console.warn('Falha ao sincronizar', e);
    setStatus('offline');
    return [];
  }
}
