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
import { View } from 'react-native';

import { Background } from '@/components/Glass';
import { setupNotifications } from '@/lib/notifications';
import { StoreProvider } from '@/lib/store';

function useOpenItemFromNotification() {
  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      const itemId = response?.notification.request.content.data?.itemId;
      if (typeof itemId === 'string') router.push({ pathname: '/editor', params: { id: itemId } });
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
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
    setupNotifications().catch((e) => console.warn('Falha ao configurar notificações', e));
  }, []);
  useOpenItemFromNotification();

  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
        <Background />
        {fontsLoaded && (
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
              animation: 'fade_from_bottom',
            }}
          />
        )}
      </View>
    </StoreProvider>
  );
}
