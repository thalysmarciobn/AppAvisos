import * as Crypto from 'expo-crypto';

// bson needs crypto.getRandomValues, which Hermes does not provide.
const g = globalThis as { crypto?: { getRandomValues?: unknown } };
if (!g.crypto?.getRandomValues) {
  g.crypto = { ...g.crypto, getRandomValues: Crypto.getRandomValues };
}
