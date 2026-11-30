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
import { ActionSheet, type SheetAction } from '@/components/ActionSheet';
import { ItemCard } from '@/components/ItemCard';
import { PressableScale, Segmented, SPRING } from '@/components/motion';
import { fixBattery, fixNotifications, useAlertHealth, type AlertHealth } from '@/lib/health';
import { getIdentity } from '@/lib/identity';
import type { SyncStatus } from '@/lib/repo';
import { useNow, useStore } from '@/lib/store';
import { font, theme } from '@/lib/theme';
import { avisoStatus, type Item, type ItemKind } from '@/lib/types';

type Filter = 'all' | ItemKind;

type Row =
  | { type: 'header'; key: string; title: string; count?: number; collapsible?: boolean }
  | { type: 'item'; key: string; item: Item };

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
  const { items, status, deleteItem, setDone, setPinned } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [fabOpen, setFabOpen] = useState(false);

  const [showDone, setShowDone] = useState(false);
  const [sheetFor, setSheetFor] = useState<Item | null>(null);
  const now = useNow();
  const health = useAlertHealth();

  const rows = useMemo<Row[]>(() => {
    const q = query.trim().toLowerCase();
    const visible = items
      .filter((i) => filter === 'all' || i.kind === filter)
      .filter(
        (i) =>
          !q ||
          i.title.toLowerCase().includes(q) ||
          i.body.toLowerCase().includes(q) ||
          i.author.name.toLowerCase().includes(q),
      );

    const byDue = (a: Item, b: Item) =>
      (a.dueAt ?? Infinity) - (b.dueAt ?? Infinity) || b.createdAt - a.createdAt;
    const open = visible.filter((i) => !(i.kind === 'aviso' && i.done));
    const pinned = open.filter((i) => i.pinned).sort(byDue);
    const rest = open.filter((i) => !i.pinned);
    const overdue = rest.filter((i) => i.kind === 'aviso' && avisoStatus(i, now) === 'overdue').sort(byDue);
    const pending = rest.filter((i) => i.kind === 'aviso' && avisoStatus(i, now) === 'pending').sort(byDue);
    const notas = rest.filter((i) => i.kind === 'nota').sort((a, b) => b.createdAt - a.createdAt);
    const done = visible
      .filter((i) => i.kind === 'aviso' && i.done)
      .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));

    const section = (key: string, title: string, list: Item[], extra?: Partial<Row>): Row[] =>
      list.length
        ? [
            { type: 'header', key: `h-${key}`, title, count: list.length, ...extra } as Row,
            ...(extra && 'collapsible' in extra && !showDone
              ? []
              : list.map((item): Row => ({ type: 'item', key: item.id, item }))),
          ]
        : [];

    return [
      ...section('pinned', 'Fixados', pinned),
      ...section('overdue', 'Atrasados', overdue),
      ...section('pending', 'Avisos pendentes', pending),
      ...section('notas', 'Notas', notas),
      ...section('done', 'Concluídos', done, { collapsible: true }),
    ];
  }, [items, filter, query, now, showDone]);

  const pendingCount = items.filter((i) => i.kind === 'aviso' && !i.done).length;
  const overdueCount = items.filter((i) => i.kind === 'aviso' && avisoStatus(i, now) === 'overdue').length;
  const notaCount = items.filter((i) => i.kind === 'nota').length;

  const create = (kind: ItemKind) => {
    setFabOpen(false);
    router.push({ pathname: '/editor', params: { kind } });
  };

  const confirmDelete = (item: Item) =>
    Alert.alert('Excluir', `Excluir "${item.title || 'sem título'}" para todos?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => deleteItem(item.id) },
    ]);

  const actionsFor = (item: Item): SheetAction[] => [
    ...(item.kind === 'aviso'
      ? [
          item.done
            ? { label: 'Reabrir aviso', icon: 'refresh' as const, onPress: () => setDone(item.id, false) }
            : {
                label: 'Marcar como concluído',
                icon: 'checkmark-circle-outline' as const,
                onPress: () => setDone(item.id, true),
              },
        ]
      : []),
    {
      label: item.pinned ? 'Desafixar' : 'Fixar no topo',
      icon: item.pinned ? ('pin' as const) : ('pin-outline' as const),
      onPress: () => setPinned(item.id, !item.pinned),
    },
    {
      label: 'Editar',
      icon: 'create-outline',
      onPress: () => router.push({ pathname: '/editor', params: { id: item.id } }),
    },
    { label: 'Excluir', icon: 'trash-outline', destructive: true, onPress: () => confirmDelete(item) },
  ];

  const header = (
    <View style={styles.headerBlock}>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <Text style={styles.title}>Avisos & Notas</Text>
          <Text style={styles.subtitle}>
            {plural(pendingCount, 'aviso pendente', 'avisos pendentes')}
            {overdueCount > 0 && (
              <Text style={styles.subtitleDanger}>
                {' '}
                · {overdueCount} atrasado{overdueCount > 1 ? 's' : ''}
              </Text>
            )}
            {' · '}
            {plural(notaCount, 'nota', 'notas')}
          </Text>
        </View>
        <View style={styles.headerSide}>
          <PressableScale
            onPress={() => router.push('/welcome')}
            accessibilityLabel="Seu perfil"
            scaleTo={0.9}
          >
            <View style={styles.me}>
              <Text style={styles.meText}>{me?.name.slice(0, 1).toUpperCase()}</Text>
            </View>
          </PressableScale>
          <SyncBadge status={status} />
        </View>
      </View>
      {health && <HealthBanner health={health} />}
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
              <SectionHeader
                row={row}
                open={showDone}
                onToggle={row.collapsible ? () => setShowDone((v) => !v) : undefined}
              />
            ) : (
              <ItemCard
                item={row.item}
                now={now}
                onPress={() => router.push({ pathname: '/editor', params: { id: row.item.id } })}
                onLongPress={() => setSheetFor(row.item)}
                onToggleDone={() => setDone(row.item.id, !row.item.done)}
              />
            )}
          </Animated.View>
        )}
        ListEmptyComponent={
          <Animated.View entering={FadeIn.duration(250)} style={styles.empty}>
            <Text style={styles.emptyTitle}>{query ? 'Nada encontrado' : 'Nada por aqui ainda'}</Text>
            <Text style={styles.emptyText}>
              {query
                ? 'Tente outra palavra ou o nome de quem publicou.'
                : 'Toque no + para criar um aviso (algo a fazer) ou uma nota.'}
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

      <ActionSheet
        title={sheetFor?.title || (sheetFor?.kind === 'aviso' ? 'Aviso' : 'Nota')}
        actions={sheetFor ? actionsFor(sheetFor) : null}
        onClose={() => setSheetFor(null)}
      />
    </View>
  );
}

/** Shown only when this phone would miss alerts; each row fixes one cause. */
function HealthBanner({ health }: { health: AlertHealth }) {
  const problems = [
    !health.notifications && {
      key: 'n',
      text: 'Notificações desativadas: você não vai ser avisado de nada.',
      action: 'Ativar',
      onPress: fixNotifications,
    },
    !health.battery && {
      key: 'b',
      text: 'Economia de bateria pode atrasar ou cortar os avisos.',
      action: 'Liberar',
      onPress: fixBattery,
    },
  ].filter(Boolean) as { key: string; text: string; action: string; onPress: () => Promise<void> }[];
  if (!problems.length) return null;
  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)}>
      <Glass strong style={styles.health}>
        {problems.map((p) => (
          <View key={p.key} style={styles.healthRow}>
            <Ionicons name="warning-outline" size={18} color={theme.danger} />
            <Text style={styles.healthText}>{p.text}</Text>
            <PressableScale onPress={() => void p.onPress().catch(() => {})} scaleTo={0.94}>
              <View style={styles.healthButton}>
                <Text style={styles.healthButtonText}>{p.action}</Text>
              </View>
            </PressableScale>
          </View>
        ))}
      </Glass>
    </Animated.View>
  );
}

function SectionHeader({
  row,
  open,
  onToggle,
}: {
  row: Extract<Row, { type: 'header' }>;
  open: boolean;
  onToggle?: () => void;
}) {
  const label = (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, row.key === 'h-overdue' && { color: theme.danger }]}>
        {row.title.toUpperCase()} · {row.count}
      </Text>
      {onToggle && <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={theme.muted} />}
    </View>
  );
  return onToggle ? (
    <Pressable onPress={onToggle} hitSlop={8}>
      {label}
    </Pressable>
  ) : (
    label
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
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    marginBottom: 10,
    marginLeft: 4,
  },
  sectionTitle: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.4, color: theme.muted },
  health: { padding: 14, gap: 12, borderColor: 'rgba(229, 72, 77, 0.35)' },
  healthRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  healthText: { flex: 1, fontFamily: font.medium, fontSize: 13, lineHeight: 18, color: theme.text },
  healthButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(229, 72, 77, 0.12)',
  },
  healthButtonText: { fontFamily: font.bold, fontSize: 13, color: theme.danger },
  subtitleDanger: { color: theme.danger, fontFamily: font.semibold },
  headerSide: { alignItems: 'flex-end', gap: 8 },
  me: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: theme.accentGradient,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  meText: { fontFamily: font.bold, fontSize: 16, color: theme.accentText },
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
