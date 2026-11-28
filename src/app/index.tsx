import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ItemCard } from '@/components/ItemCard';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import type { Item, ItemKind } from '@/lib/types';

type Filter = 'all' | ItemKind;

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tudo' },
  { key: 'nota', label: 'Notas' },
  { key: 'aviso', label: 'Avisos' },
];

/** Pending avisos by reminder time first, then everything else by last edit. */
function compareItems(a: Item, b: Item) {
  if (a.done !== b.done) return a.done ? 1 : -1;
  const aTime = a.kind === 'aviso' && !a.done ? a.remindAt : null;
  const bTime = b.kind === 'aviso' && !b.done ? b.remindAt : null;
  if (aTime != null && bTime != null) return aTime - bTime;
  if (aTime != null) return -1;
  if (bTime != null) return 1;
  return b.updatedAt - a.updatedAt;
}

/** Current time, refreshed every 30s so overdue labels stay accurate. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { items, updateItem, deleteItem } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [fabOpen, setFabOpen] = useState(false);
  const now = useNow();

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = items
      .filter((i) => filter === 'all' || i.kind === filter)
      .filter((i) => !q || i.title.toLowerCase().includes(q) || i.body.toLowerCase().includes(q))
      .sort(compareItems);
    const pinned = visible.filter((i) => i.pinned);
    const others = visible.filter((i) => !i.pinned);
    return [
      ...(pinned.length ? [{ title: 'Fixados', data: pinned }] : []),
      ...(others.length ? [{ title: pinned.length ? 'Outros' : '', data: others }] : []),
    ];
  }, [items, filter, query]);

  const create = (kind: ItemKind) => {
    setFabOpen(false);
    router.push({ pathname: '/editor', params: { kind } });
  };

  const confirmDelete = (item: Item) =>
    Alert.alert('Excluir', `Excluir "${item.title || 'sem título'}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => deleteItem(item.id) },
    ]);

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.search, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Ionicons name="search" size={18} color={theme.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar"
          placeholderTextColor={theme.muted}
          style={[styles.searchInput, { color: theme.text }]}
        />
        {!!query && (
          <Pressable onPress={() => setQuery('')} hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={theme.muted} />
          </Pressable>
        )}
      </View>

      <View style={styles.filters}>
        {FILTERS.map((f) => {
          const active = f.key === filter;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, { backgroundColor: active ? theme.accent : theme.chip }]}
            >
              <Text style={{ color: active ? theme.accentText : theme.text, fontWeight: '600' }}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(i) => i.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 100 }]}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) =>
          section.title ? (
            <Text style={[styles.sectionTitle, { color: theme.muted }]}>{section.title}</Text>
          ) : null
        }
        renderItem={({ item }) => (
          <ItemCard
            item={item}
            now={now}
            onPress={() => router.push({ pathname: '/editor', params: { id: item.id } })}
            onLongPress={() => confirmDelete(item)}
            onToggleDone={() => updateItem(item.id, { done: !item.done })}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="document-text-outline" size={48} color={theme.muted} />
            <Text style={[styles.emptyText, { color: theme.muted }]}>
              {query ? 'Nada encontrado.' : 'Nenhuma nota ou aviso ainda.\nToque no + para criar.'}
            </Text>
          </View>
        }
      />

      {fabOpen && <Pressable style={StyleSheet.absoluteFill} onPress={() => setFabOpen(false)} />}
      <View style={[styles.fabArea, { bottom: insets.bottom + 20 }]}>
        {fabOpen && (
          <>
            <FabOption icon="alarm-outline" label="Novo aviso" onPress={() => create('aviso')} />
            <FabOption icon="create-outline" label="Nova nota" onPress={() => create('nota')} />
          </>
        )}
        <Pressable
          onPress={() => setFabOpen((o) => !o)}
          style={[styles.fab, { backgroundColor: theme.accent }]}
          accessibilityLabel="Criar"
        >
          <Ionicons name={fabOpen ? 'close' : 'add'} size={30} color={theme.accentText} />
        </Pressable>
      </View>
    </View>
  );
}

function FabOption({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.fabOption, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <Ionicons name={icon} size={20} color={theme.accent} />
      <Text style={{ color: theme.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 15 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  list: { paddingHorizontal: 16 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 6,
    marginBottom: 8,
  },
  empty: { alignItems: 'center', marginTop: 80, gap: 12 },
  emptyText: { textAlign: 'center', fontSize: 15, lineHeight: 22 },
  fabArea: { position: 'absolute', right: 20, alignItems: 'flex-end', gap: 12 },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  fabOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 4,
  },
});
