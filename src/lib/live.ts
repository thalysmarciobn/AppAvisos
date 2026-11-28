import { AppRegistry, AppState } from 'react-native';
import BackgroundService from 'react-native-background-actions';

import { syncAndNotify } from './background';
import { MONGO } from './config';
import { getWatchClient } from './remote';

/**
 * Foreground service that keeps a MongoDB change stream open while the app is minimized or closed,
 * so a new aviso/nota from another phone becomes a notification within seconds.
 */

/** How long the server holds each getMore before answering empty; keeps the socket alive. */
const AWAIT_MS = 25_000;

const TASK_NAME = 'AppAvisosLive';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** True while this JS runtime is running the loop (the service lives until the app is uninstalled or force-stopped). */
let looping = false;

async function watchLoop() {
  if (looping) return;
  looping = true;
  let backoff = 2_000;
  while (looping) {
    try {
      const client = getWatchClient();
      // Catch up first: anything written while the stream was down is found by the regular sync.
      await syncAndNotify();
      const res = await client.command(MONGO.db, {
        aggregate: 'items',
        pipeline: [{ $changeStream: {} }],
        cursor: {},
      });
      let cursorId = res.cursor.id;
      backoff = 2_000;
      while (looping) {
        const more = await client.command(
          MONGO.db,
          { getMore: cursorId, collection: 'items', maxTimeMS: AWAIT_MS },
          AWAIT_MS + 15_000,
        );
        cursorId = more.cursor.id;
        if ((more.cursor.nextBatch as unknown[]).length) await syncAndNotify();
      }
    } catch (e) {
      console.warn('Stream de novidades caiu, reconectando', e);
      getWatchClient().close();
      await sleep(backoff);
      backoff = Math.min(backoff * 2, 60_000);
    }
  }
}

// When Android recreates the service on its own (low memory, crash), it starts a fresh JS runtime
// and runs the headless task by the name it was started with ("AppAvisosLive1", "AppAvisosLive2"…,
// the library appends a counter). Register those names up front so the loop resumes.
for (let i = 1; i <= 5; i++) AppRegistry.registerHeadlessTask(`${TASK_NAME}${i}`, () => watchLoop);

let starting: Promise<void> | null = null;

/**
 * Starts the service once; must be called while the app is in the foreground (Android rule).
 * Overlapping calls share one start: a second start() would tear down the service before it
 * reaches startForeground, which Android punishes by killing the app.
 */
export function startLive(): Promise<void> {
  if (BackgroundService.isRunning() || AppState.currentState !== 'active' || !MONGO.password) {
    return Promise.resolve();
  }
  starting ??= doStart().finally(() => {
    starting = null;
  });
  return starting;
}

async function doStart() {
  await BackgroundService.start(watchLoop, {
    taskName: TASK_NAME,
    taskTitle: 'Avisos & Notas',
    taskDesc: 'Conectado para receber novidades',
    taskIcon: { name: 'notification_icon', type: 'drawable' },
    color: '#F0708F',
    linkingURI: 'appavisos://',
    foregroundServiceType: ['remoteMessaging'],
  });
}
