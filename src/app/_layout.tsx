import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { StoreProvider } from '@/lib/store';
import { theme } from '@/lib/theme';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  return (
    <StoreProvider>
      <StatusBar style="dark" />
      {fontsLoaded && (
        <Stack
          screenOptions={{
            headerShown: false,
            // Each screen paints its own opaque background, so screens never show through each other.
            contentStyle: { backgroundColor: theme.bg },
            animation: 'ios_from_right',
            gestureEnabled: true,
          }}
        />
      )}
    </StoreProvider>
  );
}
