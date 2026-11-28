export type ItemKind = 'nota' | 'aviso';

export type Repeat = 'none' | 'daily' | 'weekly';

export type ColorKey = 'default' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'red';

export type Item = {
  id: string;
  kind: ItemKind;
  title: string;
  body: string;
  color: ColorKey;
  pinned: boolean;
  /** Avisos only: marked as done by the user. */
  done: boolean;
  /** Avisos only: when the reminder fires (ms timestamp). */
  remindAt: number | null;
  repeat: Repeat;
  notificationId: string | null;
  createdAt: number;
  updatedAt: number;
};

export type ItemDraft = Pick<
  Item,
  'kind' | 'title' | 'body' | 'color' | 'pinned' | 'done' | 'remindAt' | 'repeat'
>;
