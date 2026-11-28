import Storage from 'expo-sqlite/kv-store';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Item, ItemDraft } from './types';

const STORAGE_KEY = 'items.v1';

/** Keeps only the current fields, dropping leftovers from older versions (e.g. reminders). */
function normalize(raw: Item): Item {
  return {
    id: raw.id,
    kind: raw.kind,
    title: raw.title ?? '',
    body: raw.body ?? '',
    color: raw.color ?? 'default',
    pinned: !!raw.pinned,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt ?? raw.createdAt,
  };
}

function loadItems(): Item[] {
  try {
    const raw = Storage.getItemSync(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Item[]).map(normalize) : [];
  } catch (e) {
    console.warn('Falha ao carregar itens', e);
    return [];
  }
}

function persist(items: Item[]) {
  Storage.setItem(STORAGE_KEY, JSON.stringify(items)).catch((e) =>
    console.warn('Falha ao salvar itens', e),
  );
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

type Store = {
  items: Item[];
  getItem: (id: string) => Item | undefined;
  saveItem: (id: string | undefined, draft: ItemDraft) => Item;
  deleteItem: (id: string) => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>(loadItems);

  const commit = useCallback((updater: (prev: Item[]) => Item[]) => {
    setItems((prev) => {
      const next = updater(prev);
      persist(next);
      return next;
    });
  }, []);

  const getItem = useCallback((id: string) => items.find((i) => i.id === id), [items]);

  const saveItem = useCallback<Store['saveItem']>(
    (id, draft) => {
      const now = Date.now();
      const existing = id ? items.find((i) => i.id === id) : undefined;
      const item: Item = existing
        ? { ...existing, ...draft, updatedAt: now }
        : { ...draft, id: newId(), createdAt: now, updatedAt: now };
      commit((prev) =>
        existing ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev],
      );
      return item;
    },
    [items, commit],
  );

  const deleteItem = useCallback<Store['deleteItem']>(
    (id) => commit((prev) => prev.filter((i) => i.id !== id)),
    [commit],
  );

  const value = useMemo(
    () => ({ items, getItem, saveItem, deleteItem }),
    [items, getItem, saveItem, deleteItem],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
