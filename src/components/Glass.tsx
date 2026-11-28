import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { theme } from '@/lib/theme';

export type IconName = keyof typeof Ionicons.glyphMap;

/** Pastel blobs behind every screen; the glass surfaces sit on top of them. */
export function Background() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, styles.base]} />
      <View style={[styles.blob, styles.blobPink]} />
      <View style={[styles.blob, styles.blobLilac]} />
      <View style={[styles.blob, styles.blobPeach]} />
      <View style={[styles.blob, styles.blobBlue]} />
    </View>
  );
}

type GlassProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Pastel tint blended into the glass (e.g. note color). */
  tint?: string;
  strong?: boolean;
};

export function Glass({ children, style, tint, strong }: GlassProps) {
  return (
    <View
      style={[
        styles.glass,
        { backgroundColor: strong ? theme.glass.fillStrong : theme.glass.fill },
        tint ? { backgroundImage: `linear-gradient(160deg, rgba(255,255,255,0.55) 0%, ${tint} 100%)` } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

type GlassButtonProps = {
  icon: IconName;
  onPress: () => void;
  label: string;
  size?: number;
  color?: string;
};

export function GlassButton({ icon, onPress, label, size = 44, color = theme.text }: GlassButtonProps) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} hitSlop={6}>
      {({ pressed }) => (
        <Glass
          strong
          style={[
            styles.round,
            { width: size, height: size, borderRadius: size / 2 },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name={icon} size={size * 0.46} color={color} />
        </Glass>
      )}
    </Pressable>
  );
}

/** Round pink→peach button, the primary action of each screen. */
export function GradientButton({ icon, onPress, label, size = 60 }: GlassButtonProps) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label}>
      {({ pressed }) => (
        <View
          style={[
            styles.round,
            styles.gradient,
            { width: size, height: size, borderRadius: size / 2 },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name={icon} size={size * 0.45} color={theme.accentText} />
        </View>
      )}
    </Pressable>
  );
}

/** Pill switch like the alarm toggles in the reference design. */
export function Toggle({ value, onChange }: { value: boolean; onChange: () => void }) {
  return (
    <Pressable onPress={onChange} hitSlop={10} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={[styles.track, value ? styles.trackOn : styles.trackOff]}>
        <View style={[styles.knob, { alignSelf: value ? 'flex-end' : 'flex-start' }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: theme.bg,
    backgroundImage: 'linear-gradient(180deg, #F3ECFA 0%, #FBEFF3 45%, #FFF3EA 100%)',
  },
  blob: { position: 'absolute', borderRadius: 999, filter: 'blur(60px)' },
  blobPink: { width: 360, height: 360, top: 60, left: -140, backgroundColor: 'rgba(255, 158, 196, 0.55)' },
  blobLilac: { width: 320, height: 320, top: -80, right: -120, backgroundColor: 'rgba(190, 168, 255, 0.55)' },
  blobPeach: { width: 380, height: 380, bottom: -120, right: -100, backgroundColor: 'rgba(255, 205, 150, 0.5)' },
  blobBlue: { width: 260, height: 260, top: 380, left: 120, backgroundColor: 'rgba(170, 190, 255, 0.28)' },
  glass: {
    borderWidth: 1,
    borderColor: theme.glass.border,
    borderRadius: 24,
    boxShadow: theme.glass.shadow,
    overflow: 'hidden',
  },
  round: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  gradient: {
    backgroundImage: theme.accentGradient,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    boxShadow: '0px 10px 24px rgba(240, 112, 143, 0.45)',
  },
  pressed: { opacity: 0.75, transform: [{ scale: 0.96 }] },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  trackOn: { backgroundImage: theme.accentGradient },
  trackOff: { backgroundColor: 'rgba(140, 122, 150, 0.18)' },
  knob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 2px 6px rgba(0,0,0,0.18)',
  },
});
