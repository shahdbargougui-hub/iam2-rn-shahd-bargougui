import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// In Expo Go on Android (SDK 53+), the notification channel native module is broken.
// Detect Expo Go by checking for the absence of the native module's context.
// We sniff this once at startup by attempting a no-op channel call.
let notificationsAvailable: boolean | null = null;

async function probeNotifications(): Promise<boolean> {
  if (notificationsAvailable !== null) return notificationsAvailable;
  if (Platform.OS !== 'android') {
    notificationsAvailable = true;
    return true;
  }
  try {
    // A harmless permissions check: if the module is broken it throws immediately.
    await Notifications.getPermissionsAsync();
    notificationsAvailable = true;
  } catch {
    notificationsAvailable = false;
  }
  return notificationsAvailable;
}

// Set handler before any notification can arrive. This is synchronous and safe.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function configureNotifications(): Promise<void> {
  if (!(await probeNotifications())) return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    await Notifications.requestPermissionsAsync();
  }
}

export async function scheduleReminderIn(seconds: number, title: string, body: string): Promise<void> {
  if (!(await probeNotifications())) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
      },
    });
  } catch (e) {
    // Local notifications are supported in Expo Go but may still fail without a channel.
    console.warn('[notifications] scheduleNotificationAsync failed:', e);
  }
}
