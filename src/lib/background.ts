import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';

import { CHANNEL_ID, watchDeadlines } from './deadlines';
import { sync, type RemoteEvent } from './repo';

const TASK = 'appavisos-sync';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Deadline alerts follow the data in every JS runtime: the app, the live service and the periodic task.
watchDeadlines();

/** Runs every ~15 min while the app is closed: sync, then tell the person about new items from others. */
TaskManager.defineTask(TASK, async () => {
  try {
    await syncAndNotify();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
  // The socket stays open: the live service may share this runtime, and Android reclaims idle processes anyway.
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

const describe = ({ type, item }: RemoteEvent) =>
  type === 'completed'
    ? {
        title: `${item.doneBy?.name ?? 'Alguém'} concluiu um aviso`,
        body: item.title || item.body.slice(0, 120),
      }
    : {
        title: `${item.author.name} publicou ${item.kind === 'aviso' ? 'um aviso' : 'uma nota'}`,
        body: item.title || item.body.slice(0, 120),
      };

async function notifyIncoming(events: RemoteEvent[]) {
  if (!events.length) return;
  const content =
    events.length === 1
      ? { ...describe(events[0]), data: { itemId: events[0].item.id } }
      : {
          title: `${events.length} novidades`,
          body: events.map((e) => describe(e).title).join('\n'),
        };
  await Notifications.scheduleNotificationAsync({ content, trigger: { channelId: CHANNEL_ID } });
}
