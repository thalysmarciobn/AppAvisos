import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { setupBackground } from '@/lib/background';
import { getIdentity } from '@/lib/identity';
import { StoreProvider } from '@/lib/store';
import { theme } from '@/lib/theme';

/**
 * Tapping a notification opens its item. Waits until the navigator is mounted (`ready`), and
 * clears the stored "last response" once handled, or every later launch would reopen it.
 */
function useOpenItemFromNotification(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
      const itemId = response.notification.request.content.data?.itemId;
      if (typeof itemId === 'string') router.push({ pathname: '/editor', params: { id: itemId } });
    };
    Notifications.getLastNotificationResponseAsync().then(open);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready]);
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    // First launch does this from the welcome screen, after the person picks a name.
    if (getIdentity()) setupBackground().catch((e) => console.warn('Falha ao configurar notificações', e));
  }, []);
  useOpenItemFromNotification(fontsLoaded);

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
        >
          <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        </Stack>
      )}
    </StoreProvider>
  );
}
