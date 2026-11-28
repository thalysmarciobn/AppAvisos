import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { formatStamp } from '@/lib/format';
import { font, theme } from '@/lib/theme';
import type { Item } from '@/lib/types';

import { Glass } from './Glass';
import { PressableScale } from './motion';

type Props = {
  item: Item;
  onPress: () => void;
  onLongPress: () => void;
};

export function ItemCard({ item, onPress, onLongPress }: Props) {
  const tint = item.color === 'default' ? undefined : theme.notes[item.color];
  const isAviso = item.kind === 'aviso';

  return (
    <PressableScale onPress={onPress} onLongPress={onLongPress} scaleTo={0.97}>
      <Glass tint={tint} style={styles.card}>
        <View style={styles.meta}>
          <View style={[styles.kind, isAviso ? styles.kindAviso : styles.kindNota]}>
            <Ionicons
              name={isAviso ? 'megaphone' : 'document-text'}
              size={12}
              color={isAviso ? theme.accentText : theme.muted}
            />
            <Text style={[styles.kindText, isAviso && { color: theme.accentText }]}>
              {isAviso ? 'AVISO' : 'NOTA'}
            </Text>
          </View>
          {item.pinned && <Ionicons name="pin" size={14} color={theme.accent} />}
          <Text style={styles.stamp}>{formatStamp(item.createdAt)}</Text>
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
        <View style={styles.authorRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{item.author.name.slice(0, 1).toUpperCase()}</Text>
          </View>
          <Text style={styles.author} numberOfLines={1}>
            {item.author.name}
            <Text style={styles.device}> · {item.author.model}</Text>
          </Text>
        </View>
      </Glass>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, marginBottom: 12, gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  kindAviso: { backgroundImage: theme.accentGradient },
  kindNota: { backgroundColor: 'rgba(140, 122, 150, 0.12)' },
  kindText: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1, color: theme.muted },
  stamp: { flex: 1, textAlign: 'right', fontFamily: font.medium, fontSize: 12, color: theme.muted },
  title: { fontFamily: font.bold, fontSize: 18, color: theme.text },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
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
  body: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: theme.muted },
});
