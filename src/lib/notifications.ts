import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Item } from './types';

const CHANNEL_ID = 'avisos';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function setupNotifications(): Promise<boolean> {
  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Avisos',
      // eslint-disable-next-line import/namespace -- re-exported via `export *` from a .types file
      importance: Notifications.AndroidImportance.MAX,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.status === 'granted';
}

function buildTrigger(item: Item): Notifications.NotificationTriggerInput | null {
  if (item.remindAt == null) return null;
  const d = new Date(item.remindAt);
  const { SchedulableTriggerInputTypes: T } = Notifications;
  switch (item.repeat) {
    case 'daily':
      return { type: T.DAILY, hour: d.getHours(), minute: d.getMinutes(), channelId: CHANNEL_ID };
    case 'weekly':
      return {
        type: T.WEEKLY,
        weekday: d.getDay() + 1, // 1 = domingo
        hour: d.getHours(),
        minute: d.getMinutes(),
        channelId: CHANNEL_ID,
      };
    default:
      if (item.remindAt <= Date.now()) return null;
      return { type: T.DATE, date: d, channelId: CHANNEL_ID };
  }
}

/** Cancels any previous reminder for the item and schedules a new one if applicable. */
export async function syncReminder(item: Item): Promise<string | null> {
  await cancelReminder(item.notificationId);
  if (item.kind !== 'aviso' || item.done) return null;
  const trigger = buildTrigger(item);
  if (!trigger) return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: item.title || 'Aviso',
        body: item.body || undefined,
        data: { itemId: item.id },
      },
      trigger,
    });
  } catch (e) {
    console.warn('Falha ao agendar aviso', e);
    return null;
  }
}

export async function cancelReminder(notificationId: string | null): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Already fired or removed.
  }
}
