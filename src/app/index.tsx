import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutDown,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Background, Glass, GradientButton, type IconName } from '@/components/Glass';
import { ItemCard } from '@/components/ItemCard';
import { PressableScale, Segmented, SPRING } from '@/components/motion';
import { getIdentity } from '@/lib/identity';
import type { SyncStatus } from '@/lib/repo';
import { useStore } from '@/lib/store';
import { font, theme } from '@/lib/theme';
import type { Item, ItemKind } from '@/lib/types';

type Filter = 'all' | ItemKind;

type Row = { type: 'header'; key: string; title: string } | { type: 'item'; key: string; item: Item };

const TABS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tudo' },
  { key: 'aviso', label: 'Avisos' },
  { key: 'nota', label: 'Notas' },
];

const ROW_LAYOUT = LinearTransition.springify().damping(22).stiffness(220);

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const me = getIdentity();
  const { items, status, deleteItem } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [fabOpen, setFabOpen] = useState(false);

  const rows = useMemo<Row[]>(() => {
    const q = query.trim().toLowerCase();
    const visible = items
      .filter((i) => filter === 'all' || i.kind === filter)
      .filter((i) => !q || i.title.toLowerCase().includes(q) || i.body.toLowerCase().includes(q))
      .sort((a, b) => b.createdAt - a.createdAt);
    const pinned = visible.filter((i) => i.pinned);
    const others = visible.filter((i) => !i.pinned);
    const toRows = (list: Item[]): Row[] => list.map((item) => ({ type: 'item', key: item.id, item }));
    return [
      ...(pinned.length
        ? [{ type: 'header', key: 'h-pinned', title: 'Fixados' } as Row, ...toRows(pinned)]
        : []),
      ...(pinned.length && others.length
        ? [{ type: 'header', key: 'h-others', title: 'Outros' } as Row]
        : []),
      ...toRows(others),
    ];
  }, [items, filter, query]);

  const avisos = items.filter((i) => i.kind === 'aviso').length;
  const notas = items.length - avisos;

  const create = (kind: ItemKind) => {
    setFabOpen(false);
    router.push({ pathname: '/editor', params: { kind } });
  };

  const confirmDelete = (item: Item) =>
    Alert.alert('Excluir', `Excluir "${item.title || 'sem título'}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => deleteItem(item.id) },
    ]);

  const header = (
    <View style={styles.headerBlock}>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <Text style={styles.title}>Avisos & Notas</Text>
          <Text style={styles.subtitle}>
            {plural(avisos, 'aviso', 'avisos')} · {plural(notas, 'nota', 'notas')}
          </Text>
        </View>
        <SyncBadge status={status} />
      </View>
      <Glass strong style={styles.search}>
        <Ionicons name="search" size={18} color={theme.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar"
          placeholderTextColor={theme.faint}
          style={styles.searchInput}
        />
        {!!query && (
          <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)}>
            <Pressable onPress={() => setQuery('')} hitSlop={10}>
              <Ionicons name="close-circle" size={18} color={theme.muted} />
            </Pressable>
          </Animated.View>
        )}
      </Glass>
    </View>
  );

  if (!me) return <Redirect href="/welcome" />;

  return (
    <View style={styles.flex}>
      <Background />
      <Animated.FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        itemLayoutAnimation={ROW_LAYOUT}
        contentContainerStyle={[
          styles.list,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 120 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={header}
        renderItem={({ item: row }) => (
          <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)}>
            {row.type === 'header' ? (
              <Text style={styles.sectionTitle}>{row.title.toUpperCase()}</Text>
            ) : (
              <ItemCard
                item={row.item}
                onPress={() => router.push({ pathname: '/editor', params: { id: row.item.id } })}
                onLongPress={() => confirmDelete(row.item)}
              />
            )}
          </Animated.View>
        )}
        ListEmptyComponent={
          <Animated.View entering={FadeIn.duration(250)} style={styles.empty}>
            <Text style={styles.emptyTitle}>{query ? 'Nada encontrado' : 'Nada por aqui ainda'}</Text>
            <Text style={styles.emptyText}>
              {query ? 'Tente outra palavra.' : 'Toque no + para criar um aviso ou uma nota.'}
            </Text>
          </Animated.View>
        }
      />

      {fabOpen && (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(180)}
          style={[StyleSheet.absoluteFill, styles.scrim]}
        >
          <Pressable style={styles.flex} onPress={() => setFabOpen(false)} />
        </Animated.View>
      )}

      <View style={[styles.bottomBar, { bottom: insets.bottom + 16 }]}>
        <Segmented options={TABS} value={filter} onChange={setFilter} height={58} style={styles.flex} />
        <View>
          {fabOpen && (
            <View style={styles.fabMenu}>
              <FabOption
                index={1}
                icon="megaphone-outline"
                label="Novo aviso"
                onPress={() => create('aviso')}
              />
              <FabOption index={0} icon="create-outline" label="Nova nota" onPress={() => create('nota')} />
            </View>
          )}
          <Fab open={fabOpen} onPress={() => setFabOpen((o) => !o)} />
        </View>
      </View>
    </View>
  );
}

const SYNC_LABEL: Record<SyncStatus, string> = {
  idle: 'Sincronizado',
  syncing: 'Sincronizando',
  offline: 'Sem conexão',
};

/** Small pill telling whether the list matches what the other phones see. */
function SyncBadge({ status }: { status: SyncStatus }) {
  return (
    <Glass strong style={styles.badge}>
      <View style={[styles.badgeDot, styles[`dot_${status}`]]} />
      <Animated.Text key={status} entering={FadeIn.duration(200)} style={styles.badgeText}>
        {SYNC_LABEL[status]}
      </Animated.Text>
    </Glass>
  );
}

/** "+" that rotates into an "×" while the create menu is open. */
function Fab({ open, onPress }: { open: boolean; onPress: () => void }) {
  const rotation = useSharedValue(0);
  useEffect(() => {
    rotation.set(withSpring(open ? 45 : 0, SPRING));
  }, [open, rotation]);
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.get()}deg` }] }));

  return (
    <GradientButton icon="add" label={open ? 'Fechar' : 'Criar'} size={58} onPress={onPress}>
      <Animated.View style={iconStyle}>
        <Ionicons name="add" size={28} color={theme.accentText} />
      </Animated.View>
    </GradientButton>
  );
}

function FabOption({
  icon,
  label,
  onPress,
  index,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** Position from the bottom; higher options animate in slightly later. */
  index: number;
}) {
  return (
    <Animated.View
      entering={FadeInDown.springify()
        .damping(20)
        .stiffness(260)
        .delay(index * 50)}
      exiting={FadeOutDown.duration(140)}
    >
      <PressableScale onPress={onPress}>
        <Glass strong style={styles.fabOption}>
          <Ionicons name={icon} size={20} color={theme.accent} />
          <Text style={styles.fabOptionText}>{label}</Text>
        </Glass>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: 18 },
  headerBlock: { gap: 18, marginBottom: 18 },
  title: { fontFamily: font.extrabold, fontSize: 32, letterSpacing: -0.8, color: theme.text },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  badgeDot: { width: 7, height: 7, borderRadius: 4 },
  dot_idle: { backgroundColor: '#3CC48A' },
  dot_syncing: { backgroundColor: '#F5A524' },
  dot_offline: { backgroundColor: theme.faint },
  badgeText: { fontFamily: font.semibold, fontSize: 12, color: theme.muted },
  subtitle: { fontFamily: font.medium, fontSize: 14, color: theme.muted, marginTop: 2 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, fontFamily: font.medium, color: theme.text },
  sectionTitle: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: theme.muted,
    marginTop: 4,
    marginBottom: 10,
    marginLeft: 4,
  },
  empty: { alignItems: 'center', marginTop: 60, gap: 6 },
  emptyTitle: { fontFamily: font.bold, fontSize: 18, color: theme.text },
  emptyText: { fontFamily: font.regular, fontSize: 14, color: theme.muted, textAlign: 'center' },
  scrim: { backgroundColor: 'rgba(247, 238, 244, 0.7)' },
  bottomBar: {
    position: 'absolute',
    left: 18,
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  fabMenu: { position: 'absolute', bottom: 70, right: 0, gap: 10, alignItems: 'flex-end', width: 180 },
  fabOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 999,
  },
  fabOptionText: { fontFamily: font.semibold, fontSize: 15, color: theme.text },
});
