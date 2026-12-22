import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'reminders';

// Without a handler, iOS and Android decide how a notification is shown while the app is open.
export function configureNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensureReady(): Promise<boolean> {
  if (Platform.OS === 'android') {
    // The channel must exist before the first notification (Android 8+).
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Rappels',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function scheduleReminderIn(
  title: string,
  body: string,
  seconds: number,
): Promise<string | null> {
  if (!(await ensureReady())) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL_ID,
    },
  });
}

export async function scheduleDailyReminder(
  title: string,
  body: string,
  hour: number,
  minute: number,
): Promise<string | null> {
  if (!(await ensureReady())) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: CHANNEL_ID,
    },
  });
}

export type ScheduledReminder = { id: string; title: string; body: string };

// The phone owns the scheduled reminders: always ask it, never keep a second list.
export async function listReminders(): Promise<ScheduledReminder[]> {
  const requests = await Notifications.getAllScheduledNotificationsAsync();
  return requests.map((request) => ({
    id: request.identifier,
    title: request.content.title ?? 'Rappel',
    body: request.content.body ?? '',
  }));
}

export function cancelReminder(id: string): Promise<void> {
  return Notifications.cancelScheduledNotificationAsync(id);
}
