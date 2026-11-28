export type ItemKind = 'nota' | 'aviso';

export type ColorKey = 'default' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'red';

export type Item = {
  id: string;
  kind: ItemKind;
  title: string;
  body: string;
  color: ColorKey;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
};

export type ItemDraft = Pick<Item, 'kind' | 'title' | 'body' | 'color' | 'pinned'>;
