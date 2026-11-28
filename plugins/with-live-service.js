// Declares react-native-background-actions' service as a "remoteMessaging" foreground service,
// required on Android 14+. remoteMessaging (unlike dataSync) has no daily runtime limit on Android 15.
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

const SERVICE = 'com.asterinet.react.bgactions.RNBackgroundActionsTask';
const PERMISSIONS = [
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_REMOTE_MESSAGING',
  'android.permission.WAKE_LOCK',
];

module.exports = function withLiveService(config) {
  config = AndroidConfig.Permissions.withPermissions(config, PERMISSIONS);
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.service = (app.service ?? []).filter((s) => s.$['android:name'] !== SERVICE);
    app.service.push({
      $: {
        'android:name': SERVICE,
        'android:exported': 'false',
        'android:foregroundServiceType': 'remoteMessaging',
      },
    });
    return cfg;
  });
};
