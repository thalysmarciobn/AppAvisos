import type { ColorKey } from './types';

export const theme = {
  bg: '#F7EEF4',
  text: '#2B1736',
  muted: '#8C7A96',
  faint: '#B8A9C0',
  accent: '#F0708F',
  accentText: '#FFFFFF',
  accentGradient: 'linear-gradient(135deg, #FF8FAB 0%, #FFB36B 100%)',
  danger: '#E5484D',
  success: '#2FA872',
  glass: {
    fill: 'rgba(255, 255, 255, 0.52)',
    fillStrong: 'rgba(255, 255, 255, 0.78)',
    border: 'rgba(255, 255, 255, 0.85)',
    highlight: 'linear-gradient(180deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0.25) 100%)',
    shadow: '0px 10px 30px rgba(176, 120, 170, 0.18)',
  },
  /** Pastel tint used to color each note's glass card. */
  notes: {
    default: 'rgba(255, 255, 255, 0)',
    yellow: '#FFE7A3',
    green: '#C6F0D2',
    blue: '#C7DBFF',
    purple: '#DCCBFF',
    pink: '#FFC9DC',
    red: '#FFC4B8',
  } satisfies Record<ColorKey, string>,
};

export const font = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

export type Theme = typeof theme;

export const COLOR_KEYS = Object.keys(theme.notes) as ColorKey[];

/** Swatch shown in pickers; "default" is plain white glass. */
export const swatchColor = (c: ColorKey) => (c === 'default' ? '#FFFFFF' : theme.notes[c]);
