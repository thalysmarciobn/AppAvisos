import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { formatAgo, formatStamp } from '@/lib/format';
import { font, theme } from '@/lib/theme';
import { avisoStatus, type AvisoStatus, type Item } from '@/lib/types';

import { Glass, type IconName } from './Glass';
import { PressableScale } from './motion';

type Props = {
  item: Item;
  now: number;
  onPress: () => void;
  onLongPress: () => void;
  onToggleDone: () => void;
};

const STATUS_COLOR: Record<AvisoStatus, string> = {
  pending: theme.accent,
  overdue: theme.danger,
  done: theme.success,
};

export function ItemCard({ item, now, onPress, onLongPress, onToggleDone }: Props) {
  const tint = item.color === 'default' ? undefined : theme.notes[item.color];
  const aviso = item.kind === 'aviso';
  const status = aviso ? avisoStatus(item, now) : null;

  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} delayLongPress={350} scaleTo={0.97}>
      <Glass
        tint={tint}
        style={[
          styles.card,
          status && { borderLeftWidth: 4, borderLeftColor: STATUS_COLOR[status] },
          status === 'done' && styles.cardDone,
        ]}
      >
        <View style={styles.row}>
          {status && <CheckButton status={status} onPress={onToggleDone} />}
          <View style={styles.content}>
            <View style={styles.meta}>
              <View style={[styles.kind, aviso ? styles.kindAviso : styles.kindNota]}>
                <Ionicons
                  name={aviso ? 'megaphone' : 'document-text'}
                  size={11}
                  color={aviso ? theme.accentText : theme.muted}
                />
                <Text style={[styles.kindText, aviso && { color: theme.accentText }]}>
                  {aviso ? 'AVISO' : 'NOTA'}
                </Text>
              </View>
              {item.pinned && <Ionicons name="pin" size={14} color={theme.accent} />}
              <Text style={styles.stamp}>{formatStamp(item.createdAt)}</Text>
            </View>

            {!!item.title && (
              <Text style={[styles.title, status === 'done' && styles.struck]} numberOfLines={2}>
                {item.title}
              </Text>
            )}
            {!!item.body && (
              <Text style={styles.body} numberOfLines={aviso ? 3 : 5}>
                {item.body}
              </Text>
            )}
            {!item.title && !item.body && <Text style={styles.body}>Vazio</Text>}

            {status && <StatusLine item={item} status={status} now={now} />}

            <View style={styles.authorRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.author.name.slice(0, 1).toUpperCase()}</Text>
              </View>
              <Text style={styles.author} numberOfLines={1}>
                {item.author.name}
                <Text style={styles.device}> · {item.author.model}</Text>
              </Text>
            </View>
          </View>
        </View>
      </Glass>
    </PressableScale>
  );
}

/** Round check on the left of an aviso; tapping it completes or reopens it. */
function CheckButton({ status, onPress }: { status: AvisoStatus; onPress: () => void }) {
  const done = status === 'done';
  return (
    <PressableScale
      onPress={onPress}
      hitSlop={12}
      scaleTo={0.8}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={done ? 'Reabrir aviso' : 'Marcar como concluído'}
    >
      <View style={[styles.check, { borderColor: STATUS_COLOR[status] }, done && styles.checkDone]}>
        {done && <Ionicons name="checkmark" size={18} color="#FFFFFF" />}
      </View>
    </PressableScale>
  );
}

function StatusLine({ item, status, now }: { item: Item; status: AvisoStatus; now: number }) {
  let icon: IconName;
  let text: string;
  if (status === 'done') {
    icon = 'checkmark-done';
    text = `Concluído${item.doneBy ? ` por ${item.doneBy.name}` : ''}${item.doneAt ? ` · ${formatStamp(item.doneAt)}` : ''}`;
  } else if (status === 'overdue') {
    icon = 'alert-circle';
    text = `Atrasado · venceu ${formatAgo(now - item.dueAt!)}`;
  } else if (item.dueAt != null) {
    icon = 'calendar-outline';
    text = `Prazo: ${formatStamp(item.dueAt)}`;
  } else {
    icon = 'remove-circle-outline';
    text = 'Pendente · sem prazo';
  }
  const color = item.dueAt == null && status === 'pending' ? theme.muted : STATUS_COLOR[status];
  return (
    <View style={[styles.status, { backgroundColor: `${color}1A` }]}>
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.statusText, { color }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, marginBottom: 12 },
  cardDone: { opacity: 0.72 },
  row: { flexDirection: 'row', gap: 12 },
  content: { flex: 1, gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  kindAviso: { backgroundImage: theme.accentGradient },
  kindNota: { backgroundColor: 'rgba(140, 122, 150, 0.12)' },
  kindText: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1, color: theme.muted },
  stamp: { flex: 1, textAlign: 'right', fontFamily: font.medium, fontSize: 12, color: theme.muted },
  title: { fontFamily: font.bold, fontSize: 17, color: theme.text },
  struck: { textDecorationLine: 'line-through', color: theme.muted },
  body: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: theme.muted },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)',
    marginTop: 1,
  },
  checkDone: { backgroundColor: theme.success },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    maxWidth: '100%',
  },
  statusText: { fontFamily: font.semibold, fontSize: 12, flexShrink: 1 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(240, 112, 143, 0.15)',
  },
  avatarText: { fontFamily: font.bold, fontSize: 11, color: theme.accent },
  author: { flex: 1, fontFamily: font.semibold, fontSize: 12, color: theme.text },
  device: { fontFamily: font.regular, color: theme.muted },
});
