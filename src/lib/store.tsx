import Storage from 'expo-sqlite/kv-store';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { cancelReminder, syncReminder } from './notifications';
import type { Item, ItemDraft } from './types';

const STORAGE_KEY = 'items.v1';

function loadItems(): Item[] {
  try {
    const raw = Storage.getItemSync(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Item[]) : [];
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
  saveItem: (id: string | undefined, draft: ItemDraft) => Promise<Item>;
  updateItem: (id: string, patch: Partial<ItemDraft>) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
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
    async (id, draft) => {
      const now = Date.now();
      const existing = id ? items.find((i) => i.id === id) : undefined;
      const base: Item = existing
        ? { ...existing, ...draft, updatedAt: now }
        : { ...draft, id: newId(), notificationId: null, createdAt: now, updatedAt: now };
      const item = { ...base, notificationId: await syncReminder(base) };
      commit((prev) =>
        existing ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev],
      );
      return item;
    },
    [items, commit],
  );

  const updateItem = useCallback<Store['updateItem']>(
    async (id, patch) => {
      const existing = items.find((i) => i.id === id);
      if (!existing) return;
      await saveItem(id, { ...existing, ...patch });
    },
    [items, saveItem],
  );

  const deleteItem = useCallback<Store['deleteItem']>(
    async (id) => {
      const existing = items.find((i) => i.id === id);
      if (existing) await cancelReminder(existing.notificationId);
      commit((prev) => prev.filter((i) => i.id !== id));
    },
    [items, commit],
  );

  const value = useMemo(
    () => ({ items, getItem, saveItem, updateItem, deleteItem }),
    [items, getItem, saveItem, updateItem, deleteItem],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
