import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass, GradientButton, type IconName } from '@/components/Glass';
import { ItemCard } from '@/components/ItemCard';
import { formatCountdown, formatHeaderDate, formatTime, greeting, nextOccurrence } from '@/lib/format';
import { useStore } from '@/lib/store';
import { font, theme } from '@/lib/theme';
import type { Item, ItemKind } from '@/lib/types';

type Filter = 'all' | ItemKind;

const TABS: { key: Filter; label: string; icon: IconName; activeIcon: IconName }[] = [
  { key: 'all', label: 'Tudo', icon: 'albums-outline', activeIcon: 'albums' },
  { key: 'nota', label: 'Notas', icon: 'document-text-outline', activeIcon: 'document-text' },
  { key: 'aviso', label: 'Avisos', icon: 'alarm-outline', activeIcon: 'alarm' },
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

/** Current time, refreshed every 30s so countdowns and overdue labels stay accurate. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export default function HomeScreen() {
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

  const next = useMemo(() => {
    let best: { item: Item; at: number } | null = null;
    for (const item of items) {
      if (item.kind !== 'aviso' || item.done || item.remindAt == null) continue;
      const at = nextOccurrence(item.remindAt, item.repeat, now);
      if (at != null && (!best || at < best.at)) best = { item, at };
    }
    return best;
  }, [items, now]);

  const pendingCount = items.filter((i) => i.kind === 'aviso' && !i.done).length;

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
      <View style={styles.topRow}>
        <View style={styles.flex}>
          <Text style={styles.date}>{formatHeaderDate(new Date(now))}</Text>
          <Text style={styles.greeting}>{greeting(new Date(now))}!</Text>
        </View>
        <Glass strong style={styles.badge}>
          <Ionicons name="notifications-outline" size={16} color={theme.text} />
          <Text style={styles.badgeText}>{pendingCount}</Text>
        </Glass>
      </View>

      {!query && filter !== 'nota' && <NextReminder next={next} now={now} />}

      <Glass strong style={styles.search}>
        <Ionicons name="search" size={18} color={theme.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar notas e avisos"
          placeholderTextColor={theme.faint}
          style={styles.searchInput}
        />
        {!!query && (
          <Pressable onPress={() => setQuery('')} hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={theme.muted} />
          </Pressable>
        )}
      </Glass>
    </View>
  );

  return (
    <View style={styles.flex}>
      <SectionList
        sections={sections}
        keyExtractor={(i) => i.id}
        contentContainerStyle={[
          styles.list,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 120 },
        ]}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        renderSectionHeader={({ section }) =>
          section.title ? <Text style={styles.sectionTitle}>{section.title.toUpperCase()}</Text> : null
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
            <Text style={styles.emptyTitle}>{query ? 'Nada encontrado' : 'Tudo em branco'}</Text>
            <Text style={styles.emptyText}>
              {query ? 'Tente outra palavra.' : 'Toque no + para criar sua primeira nota ou aviso.'}
            </Text>
          </View>
        }
      />

      {fabOpen && <Pressable style={[StyleSheet.absoluteFill, styles.scrim]} onPress={() => setFabOpen(false)} />}

      <View style={[styles.bottomBar, { bottom: insets.bottom + 16 }]}>
        <Glass strong style={styles.tabs}>
          {TABS.map((t) => {
            const active = t.key === filter;
            return (
              <Pressable key={t.key} onPress={() => setFilter(t.key)} style={styles.flex}>
                <View style={[styles.tab, active && styles.tabActive]}>
                  <Ionicons name={active ? t.activeIcon : t.icon} size={20} color={active ? theme.text : theme.muted} />
                  <Text style={[styles.tabLabel, active && { color: theme.text }]}>{t.label}</Text>
                </View>
              </Pressable>
            );
          })}
        </Glass>
        <View>
          {fabOpen && (
            <View style={styles.fabMenu}>
              <FabOption icon="alarm-outline" label="Novo aviso" onPress={() => create('aviso')} />
              <FabOption icon="create-outline" label="Nova nota" onPress={() => create('nota')} />
            </View>
          )}
          <GradientButton
            icon={fabOpen ? 'close' : 'add'}
            label="Criar"
            size={64}
            onPress={() => setFabOpen((o) => !o)}
          />
        </View>
      </View>
    </View>
  );
}

/** Hero block: big glowing orb with the time of the next reminder. */
function NextReminder({ next, now }: { next: { item: Item; at: number } | null; now: number }) {
  const when = next ? new Date(next.at) : null;
  return (
    <Pressable
      disabled={!next}
      onPress={() => next && router.push({ pathname: '/editor', params: { id: next.item.id } })}
      style={styles.hero}
    >
      <View style={styles.halo}>
        <View style={styles.ring} />
        <View style={styles.orb} />
      </View>
      {when && next ? (
        <>
          <Text style={styles.heroLabel}>PRÓXIMO AVISO</Text>
          <Text style={styles.heroTime}>{formatTime(when)}</Text>
          <Glass strong style={styles.heroPill}>
            <View style={styles.dot} />
            <Text style={styles.heroPillText} numberOfLines={1}>
              {formatCountdown(next.at - now)} · {next.item.title || 'Aviso'}
            </Text>
          </Glass>
        </>
      ) : (
        <>
          <Text style={styles.heroLabel}>NENHUM AVISO PENDENTE</Text>
          <Text style={[styles.heroTime, styles.heroCalm]}>Tudo tranquilo</Text>
        </>
      )}
    </Pressable>
  );
}

function FabOption({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress}>
      {({ pressed }) => (
        <Glass strong style={[styles.fabOption, pressed && { opacity: 0.8 }]}>
          <Ionicons name={icon} size={20} color={theme.accent} />
          <Text style={styles.fabOptionText}>{label}</Text>
        </Glass>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingHorizontal: 18 },
  headerBlock: { gap: 18, marginBottom: 18 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  date: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 1.4, color: theme.muted },
  greeting: { fontFamily: font.bold, fontSize: 24, color: theme.text, marginTop: 2 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  badgeText: { fontFamily: font.bold, fontSize: 14, color: theme.text },
  hero: { alignItems: 'center', paddingVertical: 8 },
  halo: { width: 190, height: 190, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  ring: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
    borderStyle: 'dashed',
    backgroundImage: 'radial-gradient(circle, rgba(255,170,200,0.55) 0%, rgba(255,200,220,0) 70%)',
  },
  orb: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundImage: 'radial-gradient(circle at 35% 30%, #FFF6C8 0%, #FFD25E 45%, #FFAA3B 100%)',
    boxShadow: '0px 0px 40px rgba(255, 170, 80, 0.75), 0px 0px 90px rgba(255, 140, 180, 0.6)',
  },
  heroLabel: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.6, color: theme.muted },
  heroTime: { fontFamily: font.extrabold, fontSize: 64, letterSpacing: -2, color: theme.text, lineHeight: 74 },
  heroCalm: { fontSize: 32, letterSpacing: -0.5, lineHeight: 44 },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    maxWidth: '90%',
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundImage: theme.accentGradient },
  heroPillText: { fontFamily: font.semibold, fontSize: 13, color: theme.text, flexShrink: 1 },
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
  empty: { alignItems: 'center', marginTop: 30, gap: 6 },
  emptyTitle: { fontFamily: font.bold, fontSize: 18, color: theme.text },
  emptyText: { fontFamily: font.regular, fontSize: 14, color: theme.muted, textAlign: 'center' },
  scrim: { backgroundColor: 'rgba(247, 238, 244, 0.55)' },
  bottomBar: {
    position: 'absolute',
    left: 18,
    right: 18,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  tabs: { flex: 1, flexDirection: 'row', padding: 6, borderRadius: 999, height: 64 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 999, gap: 2 },
  tabActive: { backgroundColor: 'rgba(255,255,255,0.95)', boxShadow: '0px 4px 12px rgba(176,120,170,0.18)' },
  tabLabel: { fontFamily: font.semibold, fontSize: 11, color: theme.muted },
  fabMenu: { position: 'absolute', bottom: 76, right: 0, gap: 10, alignItems: 'flex-end', width: 180 },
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
