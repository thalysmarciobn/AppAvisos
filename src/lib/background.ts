import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';

import { closeClient } from './remote';
import { sync } from './repo';
import type { Item } from './types';

const TASK = 'appavisos-sync';
const CHANNEL_ID = 'novidades';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Runs every ~15 min while the app is closed: sync, then tell the person about new items from others. */
TaskManager.defineTask(TASK, async () => {
  try {
    await syncAndNotify();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  } finally {
    closeClient();
  }
});

export async function setupBackground(): Promise<void> {
  if (Platform.OS === 'android') {
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Novos avisos e notas',
      // eslint-disable-next-line import/namespace -- re-exported via `export *` from a .types file
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') await Notifications.requestPermissionsAsync();
  if (!(await TaskManager.isTaskRegisteredAsync(TASK))) {
    await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
  }
}

/**
 * Syncs and, unless the app is on screen (the list already shows it), notifies about
 * items other phones created. Shared by the periodic task and the live service.
 */
export async function syncAndNotify(): Promise<void> {
  const incoming = await sync();
  if (AppState.currentState !== 'active') await notifyIncoming(incoming);
}

async function notifyIncoming(items: Item[]) {
  if (!items.length) return;
  const [first] = items;
  const what = (i: Item) => (i.kind === 'aviso' ? 'um aviso' : 'uma nota');
  const content =
    items.length === 1
      ? {
          title: `${first.author.name} publicou ${what(first)}`,
          body: first.title || first.body.slice(0, 120) || undefined,
          data: { itemId: first.id },
        }
      : {
          title: `${items.length} novidades`,
          body: `De ${[...new Set(items.map((i) => i.author.name))].join(', ')}`,
        };
  await Notifications.scheduleNotificationAsync({ content, trigger: { channelId: CHANNEL_ID } });
}
