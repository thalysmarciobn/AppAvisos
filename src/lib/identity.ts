import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import Storage from 'expo-sqlite/kv-store';

import type { Author } from './types';

const KEY = 'identity.v1';

let cached: Author | null | undefined;

/** This phone's identity, or null before the person has chosen a name. */
export function getIdentity(): Author | null {
  if (cached !== undefined) return cached;
  try {
    const raw = Storage.getItemSync(KEY);
    cached = raw ? (JSON.parse(raw) as Author) : null;
  } catch {
    cached = null;
  }
  return cached;
}

export function setIdentityName(name: string): Author {
  const current = getIdentity();
  const identity: Author = {
    deviceId: current?.deviceId ?? Crypto.randomUUID(),
    name: name.trim(),
    model: Device.modelName ?? Device.deviceName ?? 'Android',
  };
  Storage.setItemSync(KEY, JSON.stringify(identity));
  cached = identity;
  return identity;
}
