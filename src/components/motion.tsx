import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { font, theme } from '@/lib/theme';

/** Shared spring so every moving part of the app feels the same. */
export const SPRING = { damping: 22, stiffness: 260, mass: 0.7 };

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** How far the element shrinks while pressed. */
  scaleTo?: number;
};

/** Pressable that springs down slightly while touched. */
export function PressableScale({
  style,
  children,
  scaleTo = 0.96,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        scale.set(withSpring(scaleTo, SPRING));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        scale.set(withSpring(1, SPRING));
        onPressOut?.(e);
      }}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}

type SegmentedProps<K extends string> = {
  options: { key: K; label: string; icon?: (active: boolean) => ReactNode }[];
  value: K;
  onChange: (key: K) => void;
  height?: number;
  style?: StyleProp<ViewStyle>;
};

const PAD = 5;
const BORDER = 1;
/** Room taken by padding and border on each side. */
const INSET = PAD + BORDER;

/** Glass pill with a white indicator that slides to the selected option. */
export function Segmented<K extends string>({
  options,
  value,
  onChange,
  height = 56,
  style,
}: SegmentedProps<K>) {
  const [width, setWidth] = useState(0);
  const segment = width > 0 ? (width - INSET * 2) / options.length : 0;
  const pill = height - INSET * 2;
  const index = Math.max(
    0,
    options.findIndex((o) => o.key === value),
  );

  const x = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (!segment) return;
    // Jump into place on first layout, spring on every change after that.
    x.set(placed.current ? withSpring(index * segment, SPRING) : index * segment);
    placed.current = true;
  }, [index, segment, x]);
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      style={[styles.segmented, { height, borderRadius: height / 2 }, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {segment > 0 && (
        <Animated.View
          style={[styles.indicator, { width: segment, height: pill, borderRadius: pill / 2 }, indicator]}
        />
      )}
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => onChange(o.key)}
            style={styles.option}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            {o.icon?.(active)}
            <Text style={[styles.label, active && styles.labelActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segmented: {
    flexDirection: 'row',
    padding: PAD,
    backgroundColor: theme.glass.fill,
    borderWidth: BORDER,
    borderColor: theme.glass.border,
    boxShadow: theme.glass.shadow,
  },
  indicator: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 3px 10px rgba(176, 120, 170, 0.22)',
  },
  option: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  label: { fontFamily: font.semibold, fontSize: 14, color: theme.muted },
  labelActive: { fontFamily: font.bold, color: theme.text },
});
