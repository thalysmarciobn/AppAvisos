import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { startLive } from './live';
import { repo, sync, type SyncStatus } from './repo';
import type { Item, ItemDraft } from './types';

/** Safety net while on screen; the live change stream usually delivers changes sooner. */
const FOREGROUND_SYNC_MS = 15_000;

/** Keeps the app in sync while it is on screen and starts the live service for when it is not. */
export function StoreProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      void sync();
      startLive().catch((e) => console.warn('Falha ao iniciar serviço de novidades', e));
      timer ??= setInterval(() => void sync(), FOREGROUND_SYNC_MS);
    };
    const stop = () => {
      // The connection stays open: the live service keeps using it while minimized.
      if (timer) clearInterval(timer);
      timer = null;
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
  saveItem: (id: string | undefined, draft: ItemDraft) => Item | null;
  deleteItem: (id: string) => void;
  setDone: (id: string, done: boolean) => void;
  setPinned: (id: string, pinned: boolean) => void;
};

export function useStore(): Store {
  const { items: all, status } = useSyncExternalStore(repo.subscribe, repo.getSnapshot);
  const items = useMemo(() => all.filter((i) => !i.deleted), [all]);
  const getItem = useCallback((id: string) => items.find((i) => i.id === id), [items]);
  return {
    items,
    status,
    getItem,
    saveItem: repo.save,
    deleteItem: repo.remove,
    setDone: repo.setDone,
    setPinned: repo.setPinned,
  };
}

/** Current time, refreshed every 30s so "atrasado" appears without user interaction. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}
