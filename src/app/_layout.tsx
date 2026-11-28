import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { setupNotifications } from '@/lib/notifications';
import { StoreProvider } from '@/lib/store';
import { useTheme } from '@/lib/theme';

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
  const theme = useTheme();
  const scheme = useColorScheme();

  useEffect(() => {
    setupNotifications().catch((e) => console.warn('Falha ao configurar notificações', e));
  }, []);
  useOpenItemFromNotification();

  return (
    <StoreProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.bg },
          headerTintColor: theme.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Avisos & Notas' }} />
        <Stack.Screen name="editor" options={{ title: '' }} />
      </Stack>
    </StoreProvider>
  );
}
