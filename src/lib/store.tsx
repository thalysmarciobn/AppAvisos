import { useCallback, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { closeClient } from './remote';
import { repo, sync, type SyncStatus } from './repo';
import type { Item, ItemDraft } from './types';

/** How often an open app checks for changes from other phones. */
const FOREGROUND_SYNC_MS = 8_000;

/** Keeps the app in sync while it is on screen and drops the connection when it leaves. */
export function StoreProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      void sync();
      timer ??= setInterval(() => void sync(), FOREGROUND_SYNC_MS);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
      closeClient();
    };
    if (AppState.currentState === 'active') start();
    const sub = AppState.addEventListener('change', (s) => (s === 'active' ? start() : stop()));
    return () => {
      sub.remove();
      stop();
    };
  }, []);

  return children;
}

type Store = {
  items: Item[];
  status: SyncStatus;
  getItem: (id: string) => Item | undefined;
  saveItem: (id: string | undefined, draft: ItemDraft) => Item;
  deleteItem: (id: string) => void;
};

export function useStore(): Store {
  const { items: all, status } = useSyncExternalStore(repo.subscribe, repo.getSnapshot);
  const items = useMemo(() => all.filter((i) => !i.deleted), [all]);
  const getItem = useCallback((id: string) => items.find((i) => i.id === id), [items]);
  return { items, status, getItem, saveItem: repo.save, deleteItem: repo.remove };
}
