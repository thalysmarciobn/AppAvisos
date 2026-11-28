import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatReminder } from '@/lib/format';
import { useTheme } from '@/lib/theme';
import type { Item } from '@/lib/types';

type Props = {
  item: Item;
  /** Current time, used to flag overdue avisos. */
  now: number;
  onPress: () => void;
  onLongPress: () => void;
  onToggleDone: () => void;
};

export function ItemCard({ item, now, onPress, onLongPress, onToggleDone }: Props) {
  const theme = useTheme();
  const isAviso = item.kind === 'aviso';
  const overdue =
    isAviso && !item.done && item.repeat === 'none' && item.remindAt != null && item.remindAt < now;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: theme.border }}
      style={[
        styles.card,
        { backgroundColor: theme.notes[item.color], borderColor: theme.border },
        item.done && styles.dim,
      ]}
    >
      <View style={styles.row}>
        {isAviso && (
          <Pressable onPress={onToggleDone} hitSlop={12} style={styles.check}>
            <Ionicons
              name={item.done ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={item.done ? theme.accent : theme.muted}
            />
          </Pressable>
        )}
        <View style={styles.content}>
          {!!item.title && (
            <Text
              style={[styles.title, { color: theme.text }, item.done && styles.strike]}
              numberOfLines={2}
            >
              {item.title}
            </Text>
          )}
          {!!item.body && (
            <Text style={[styles.body, { color: theme.muted }]} numberOfLines={5}>
              {item.body}
            </Text>
          )}
          {!item.title && !item.body && (
            <Text style={[styles.body, { color: theme.muted, fontStyle: 'italic' }]}>Vazio</Text>
          )}
          {isAviso && item.remindAt != null && (
            <View style={styles.reminder}>
              <Ionicons
                name={item.repeat === 'none' ? 'alarm-outline' : 'repeat'}
                size={14}
                color={overdue ? theme.danger : theme.accent}
              />
              <Text style={[styles.reminderText, { color: overdue ? theme.danger : theme.accent }]}>
                {formatReminder(item.remindAt, item.repeat)}
                {overdue ? ' · atrasado' : ''}
              </Text>
            </View>
          )}
        </View>
        {item.pinned && <Ionicons name="pin" size={16} color={theme.muted} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 10,
    overflow: 'hidden',
  },
  dim: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  check: { paddingTop: 1 },
  content: { flex: 1, gap: 4 },
  title: { fontSize: 16, fontWeight: '600' },
  strike: { textDecorationLine: 'line-through' },
  body: { fontSize: 14, lineHeight: 20 },
  reminder: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  reminderText: { fontSize: 13, fontWeight: '500' },
});
