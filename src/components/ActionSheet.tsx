import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font, theme } from '@/lib/theme';

import type { IconName } from './Glass';
import { PressableScale } from './motion';

export type SheetAction = {
  label: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean;
};

type Props = {
  title?: string;
  actions: SheetAction[] | null;
  onClose: () => void;
};

/** Bottom sheet with a few actions; `actions === null` means closed. */
export function ActionSheet({ title, actions, onClose }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!actions} transparent statusBarTranslucent animationType="none" onRequestClose={onClose}>
      {actions && (
        <View style={styles.root}>
          <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(160)} style={styles.scrim}>
            <Pressable style={styles.fill} onPress={onClose} />
          </Animated.View>
          <Animated.View
            entering={SlideInDown.springify().damping(22).stiffness(240)}
            exiting={SlideOutDown.duration(180)}
            style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}
          >
            <View style={styles.handle} />
            {!!title && (
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
            )}
            {actions.map((a) => (
              <PressableScale
                key={a.label}
                scaleTo={0.98}
                onPress={() => {
                  onClose();
                  a.onPress();
                }}
              >
                <View style={styles.action}>
                  <View style={[styles.iconWrap, a.destructive && styles.iconWrapDanger]}>
                    <Ionicons name={a.icon} size={20} color={a.destructive ? theme.danger : theme.accent} />
                  </View>
                  <Text style={[styles.label, a.destructive && { color: theme.danger }]}>{a.label}</Text>
                </View>
              </PressableScale>
            ))}
          </Animated.View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  fill: { flex: 1 },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(43, 23, 54, 0.28)',
  },
  sheet: {
    backgroundColor: '#FCF7FA',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 4,
    boxShadow: '0px -10px 30px rgba(176, 120, 170, 0.2)',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(140, 122, 150, 0.3)',
    marginBottom: 8,
  },
  title: { fontFamily: font.bold, fontSize: 15, color: theme.muted, paddingHorizontal: 8, paddingBottom: 6 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 8 },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(240, 112, 143, 0.12)',
  },
  iconWrapDanger: { backgroundColor: 'rgba(229, 72, 77, 0.1)' },
  label: { fontFamily: font.semibold, fontSize: 16, color: theme.text },
});
