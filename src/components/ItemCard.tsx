import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDate, formatTime, REPEAT_LABELS } from '@/lib/format';
import { font, theme } from '@/lib/theme';
import type { Item } from '@/lib/types';

import { Glass, Toggle } from './Glass';

type Props = {
  item: Item;
  /** Current time, used to flag overdue avisos. */
  now: number;
  onPress: () => void;
  onLongPress: () => void;
  onToggleDone: () => void;
};

export function ItemCard({ item, now, onPress, onLongPress, onToggleDone }: Props) {
  const tint = item.color === 'default' ? undefined : theme.notes[item.color];
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress}>
      {({ pressed }) => (
        <Glass tint={tint} style={[styles.card, pressed && styles.pressed, item.done && styles.dim]}>
          {item.kind === 'aviso' ? (
            <AvisoContent item={item} now={now} onToggleDone={onToggleDone} />
          ) : (
            <NotaContent item={item} />
          )}
        </Glass>
      )}
    </Pressable>
  );
}

function NotaContent({ item }: { item: Item }) {
  return (
    <View style={styles.content}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>NOTA</Text>
        {item.pinned && <Ionicons name="pin" size={13} color={theme.muted} />}
      </View>
      {!!item.title && (
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
      )}
      {!!item.body && (
        <Text style={styles.body} numberOfLines={5}>
          {item.body}
        </Text>
      )}
      {!item.title && !item.body && <Text style={styles.body}>Vazio</Text>}
    </View>
  );
}

function AvisoContent({ item, now, onToggleDone }: { item: Item; now: number; onToggleDone: () => void }) {
  const when = item.remindAt != null ? new Date(item.remindAt) : null;
  const overdue = !item.done && item.repeat === 'none' && item.remindAt != null && item.remindAt < now;
  const detail = !when
    ? 'Sem horário'
    : item.repeat === 'none'
      ? formatDate(when)
      : item.repeat === 'weekly'
        ? `${REPEAT_LABELS.weekly} · ${formatDate(when).split(',')[0]}`
        : REPEAT_LABELS.daily;

  return (
    <View style={styles.avisoRow}>
      <View style={styles.content}>
        <View style={styles.labelRow}>
          <Text style={[styles.label, overdue && { color: theme.danger }]}>
            {overdue ? 'ATRASADO' : 'AVISO'}
          </Text>
          {item.pinned && <Ionicons name="pin" size={13} color={theme.muted} />}
        </View>
        <View style={styles.timeRow}>
          <Text style={[styles.time, item.done && styles.strike]}>{when ? formatTime(when) : '--:--'}</Text>
          <Text style={styles.when}>
            {item.repeat !== 'none' && <Ionicons name="repeat" size={12} color={theme.muted} />} {detail}
          </Text>
        </View>
        <Text style={[styles.avisoTitle, item.done && styles.strike]} numberOfLines={2}>
          {item.title || item.body || 'Aviso'}
        </Text>
      </View>
      <Toggle value={!item.done} onChange={onToggleDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, marginBottom: 12 },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  dim: { opacity: 0.6 },
  content: { flex: 1, gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: theme.muted },
  title: { fontFamily: font.bold, fontSize: 18, color: theme.text },
  body: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: theme.muted },
  avisoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  timeRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  time: { fontFamily: font.extrabold, fontSize: 30, color: theme.text, letterSpacing: -0.5 },
  when: { fontFamily: font.medium, fontSize: 13, color: theme.muted },
  avisoTitle: { fontFamily: font.semibold, fontSize: 15, color: theme.text },
  strike: { textDecorationLine: 'line-through', color: theme.muted },
});
