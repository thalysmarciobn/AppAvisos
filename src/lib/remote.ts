import * as Crypto from 'expo-crypto';

import { MONGO } from './config';
import { MongoClient } from './mongo/client';
import { openTlsTransport } from './mongo/transport';

let client: MongoClient | null = null;

/** Shared connection to Atlas, opened lazily. */
export function getClient(): MongoClient {
  client ??= new MongoClient({
    hosts: MONGO.hosts,
    user: MONGO.user,
    password: MONGO.password,
    openTransport: openTlsTransport,
    randomBytes: (n) => Crypto.getRandomBytes(n),
  });
  return client;
}

/** Drops the socket (e.g. when the app goes to background) to save battery and free-tier connections. */
export function closeClient() {
  client?.close();
}
