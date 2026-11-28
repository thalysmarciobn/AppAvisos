import * as Crypto from 'expo-crypto';

import { MONGO } from './config';
import { MongoClient } from './mongo/client';
import { openTlsTransport } from './mongo/transport';

let client: MongoClient | null = null;
let watchClient: MongoClient | null = null;

const create = () =>
  new MongoClient({
    hosts: MONGO.hosts,
    user: MONGO.user,
    password: MONGO.password,
    openTransport: openTlsTransport,
    randomBytes: (n) => Crypto.getRandomBytes(n),
  });

/** Shared connection to Atlas, opened lazily. */
export function getClient(): MongoClient {
  client ??= create();
  return client;
}

/**
 * Separate connection for the change stream: the server answers one request at a time per
 * connection, so a long-waiting getMore would otherwise hold up regular syncs.
 */
export function getWatchClient(): MongoClient {
  watchClient ??= create();
  return watchClient;
}

/** Drops the socket (e.g. when the app goes to background) to save battery and free-tier connections. */
export function closeClient() {
  client?.close();
}
