// Order matters: polyfills before bson loads, and the background task must be defined at startup
// (also when Android wakes the app headless just to run it).
import './src/lib/polyfills';
import './src/lib/background';
import './src/lib/live';
import 'expo-router/entry';
