import { useColorScheme } from 'react-native';

import type { ColorKey } from './types';

const light = {
  bg: '#F7F6F3',
  surface: '#FFFFFF',
  text: '#1F1F1F',
  muted: '#6B6B6B',
  border: '#E3E1DC',
  accent: '#E08E00',
  accentText: '#FFFFFF',
  danger: '#D93025',
  chip: '#ECEAE5',
  notes: {
    default: '#FFFFFF',
    yellow: '#FFF4C2',
    green: '#DDF5E0',
    blue: '#DCEBFF',
    purple: '#ECE1FF',
    pink: '#FFE0EC',
    red: '#FFDCD6',
  } satisfies Record<ColorKey, string>,
};

const dark: typeof light = {
  bg: '#121212',
  surface: '#1E1E1E',
  text: '#ECECEC',
  muted: '#9A9A9A',
  border: '#2E2E2E',
  accent: '#F5A524',
  accentText: '#1A1A1A',
  danger: '#FF6B5E',
  chip: '#2A2A2A',
  notes: {
    default: '#1E1E1E',
    yellow: '#4A3F12',
    green: '#1D3B24',
    blue: '#1B2F4D',
    purple: '#33264D',
    pink: '#4A2133',
    red: '#4D2420',
  },
};

export type Theme = typeof light;

export const COLOR_KEYS = Object.keys(light.notes) as ColorKey[];

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
