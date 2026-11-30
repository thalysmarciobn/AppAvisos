export type ItemKind = 'nota' | 'aviso';

export type ColorKey = 'default' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'red';

/** Who wrote something: the person's chosen name plus the phone it came from. */
export type Author = {
  deviceId: string;
  name: string;
  model: string;
};

/**
 * A nota is free text. An aviso is something to be done: it may have a deadline (dueAt),
 * becomes overdue when that passes, and is closed by someone marking it done.
 */
export type Item = {
  id: string;
  kind: ItemKind;
  title: string;
  body: string;
  color: ColorKey;
  /** Shown at the top of the list, for everyone. */
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  author: Author;
  /** Last person to edit, when different from the author. */
  editor?: Author;
  /** Soft delete, so the removal reaches the other phones. */
  deleted?: boolean;
  /** Aviso only: deadline (ms). */
  dueAt?: number | null;
  /** Aviso only: closed, with who and when. */
  done?: boolean;
  doneAt?: number | null;
  doneBy?: Author | null;
};

export type ItemDraft = Pick<Item, 'kind' | 'title' | 'body' | 'color' | 'pinned' | 'dueAt'>;

export type AvisoStatus = 'pending' | 'overdue' | 'done';

export function avisoStatus(item: Item, now: number): AvisoStatus {
  if (item.done) return 'done';
  return item.dueAt != null && item.dueAt < now ? 'overdue' : 'pending';
}
