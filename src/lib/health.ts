import * as Battery from 'expo-battery';
import Constants from 'expo-constants';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

/**
 * Whether this phone can actually deliver alerts: notifications allowed, and the app exempt from
 * battery optimization (otherwise Android may stop the live service after a while).
 */
export type AlertHealth = { notifications: boolean; battery: boolean };

const PACKAGE = Constants.expoConfig?.android?.package ?? '';

async function check(): Promise<AlertHealth> {
  const { status } = await Notifications.getPermissionsAsync();
  const optimized = Platform.OS === 'android' ? await Battery.isBatteryOptimizationEnabledAsync() : false;
  return { notifications: status === 'granted', battery: !optimized };
}

/** Re-checked every time the app comes back to the foreground (e.g. returning from Settings). */
export function useAlertHealth(): AlertHealth | null {
  const [health, setHealth] = useState<AlertHealth | null>(null);
  const refresh = useCallback(() => {
    check()
      .then(setHealth)
      .catch(() => {});
  }, []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);
  return health;
}

export async function fixNotifications() {
  const { canAskAgain } = await Notifications.getPermissionsAsync();
  if (canAskAgain) {
    await Notifications.requestPermissionsAsync();
    return;
  }
  // Denied for good: only the system settings screen can turn them back on.
  await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.APP_NOTIFICATION_SETTINGS, {
    extra: { 'android.provider.extra.APP_PACKAGE': PACKAGE },
  });
}

export async function fixBattery() {
  await IntentLauncher.startActivityAsync(
    IntentLauncher.ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
    {
      data: `package:${PACKAGE}`,
    },
  );
}
