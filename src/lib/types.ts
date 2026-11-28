export type ItemKind = 'nota' | 'aviso';

export type ColorKey = 'default' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'red';

/** Who wrote something: the person's chosen name plus the phone it came from. */
export type Author = {
  deviceId: string;
  name: string;
  model: string;
};

export type Item = {
  id: string;
  kind: ItemKind;
  title: string;
  body: string;
  color: ColorKey;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  author: Author;
  /** Last person to edit, when different from the author. */
  editor?: Author;
  /** Soft delete, so the removal reaches the other phones. */
  deleted?: boolean;
};

export type ItemDraft = Pick<Item, 'kind' | 'title' | 'body' | 'color' | 'pinned'>;
