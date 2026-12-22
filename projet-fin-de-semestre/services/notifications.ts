import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { DoseWithMedication } from '../db/types';
import { formatTime } from './dates';
import { followUpIdentifier, planReminders, ReminderKind } from './reminderPlan';

const channelId = 'dose-reminders';
export const doseCategoryId = 'dose';
export const takeActionId = 'take';

let remindersShownInApp = false;

/**
 * While Medika is open and signed in, the live pill presents dose reminders itself, so the system banner is
 * skipped. The reminder still plays its sound and stays in the notification list.
 */
export function showRemindersInApp(enabled: boolean) {
  remindersShownInApp = enabled;
}

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const isDose = typeof notification.request.content.data?.doseId === 'string';
    return {
      shouldShowBanner: !(remindersShownInApp && isDose),
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    };
  },
});

export async function prepareNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Rappels de prises',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0D8A94',
    });
  }

  await Notifications.setNotificationCategoryAsync(doseCategoryId, [
    {
      identifier: takeActionId,
      buttonTitle: 'Marquer comme pris',
      options: { opensAppToForeground: true },
    },
  ]).catch(() => undefined);
}

export async function hasNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  return current.granted;
}

export async function canAskForNotifications(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  return current.granted || current.canAskAgain;
}

export async function requestNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;

  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return requested.granted;
}

export async function cancelAllReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// The version tag reschedules reminders made before the current wording, so each one matches the dose exactly.
function reminderVersion(dose: DoseWithMedication, kind: ReminderKind): string {
  return `v3|${kind}|${dose.scheduledAt}|${dose.name}|${dose.dosage}|${dose.form}|${dose.instructions}`;
}

/** What the live pill needs to show a reminder, as stored in the notification's data. */
export type ReminderData = {
  doseId: string;
  name?: string;
  dosage?: string;
  form?: string;
  scheduledAt?: string;
  followUp?: boolean;
};

// The turquoise that tints the reminder's icon and app name in the banner.
const accent = '#0C8C97';

/**
 * A reminder as it pops up over other apps: the medicine as the headline, what to take and when as the
 * message, like a chat notification. The follow-up says the dose is still waiting.
 */
function reminderContent(dose: DoseWithMedication, kind: ReminderKind): Notifications.NotificationContentInput {
  const instructions = dose.instructions.trim();
  const time = formatTime(dose.scheduledAt);
  const data: ReminderData & { version: string } = {
    doseId: dose.id,
    name: dose.name,
    dosage: dose.dosage,
    form: dose.form,
    scheduledAt: dose.scheduledAt,
    followUp: kind === 'followUp',
    version: reminderVersion(dose, kind),
  };
  const title = kind === 'main' ? `💊 C’est l’heure : ${dose.name}` : `💊 ${dose.name} : pas encore pris`;
  const body =
    kind === 'main'
      ? `Prendre ${dose.dosage} · prévu à ${time}.${instructions ? ` ${instructions}` : ''}`
      : `Prévu à ${time} (${dose.dosage}). Marquez-le comme pris une fois la prise faite.`;
  return {
    title,
    body,
    data,
    categoryIdentifier: doseCategoryId,
    color: accent,
    priority: Notifications.AndroidNotificationPriority.MAX,
    vibrate: [0, 250, 250, 250],
  };
}

const testReminderId = 'medika-test-reminder';

/**
 * Makes the scheduled reminders match `doses` exactly: removes reminders for doses that were taken, deleted or
 * changed, and adds the missing ones, including the follow-up 15 minutes after each dose.
 */
export async function syncReminders(doses: DoseWithMedication[]) {
  const desired = new Map(planReminders(doses, Date.now()).map((reminder) => [reminder.identifier, reminder]));
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();

  for (const request of scheduled) {
    if (request.identifier === testReminderId) continue;
    const reminder = desired.get(request.identifier);
    if (reminder && request.content.data?.version === reminderVersion(reminder.dose, reminder.kind)) {
      desired.delete(request.identifier);
    } else {
      await Notifications.cancelScheduledNotificationAsync(request.identifier).catch(() => undefined);
    }
  }

  for (const reminder of desired.values()) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.identifier,
      content: reminderContent(reminder.dose, reminder.kind),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(reminder.at),
        channelId,
      },
    });
  }
}

/** Clears a dose's reminder and its follow-up from the notification list once the dose is taken. */
export async function dismissDoseReminders(doseId: string) {
  await Promise.all(
    [doseId, followUpIdentifier(doseId)].map((id) => Notifications.dismissNotificationAsync(id).catch(() => undefined))
  );
}

/** Sends a sample reminder in a few seconds, so someone can leave the app and see how reminders arrive. */
export async function sendTestReminder(delaySeconds = 10) {
  await Notifications.cancelScheduledNotificationAsync(testReminderId).catch(() => undefined);
  await Notifications.scheduleNotificationAsync({
    identifier: testReminderId,
    content: {
      title: '💊 Rappel de test',
      body: 'Vos rappels de prise arriveront comme ceci, même quand Medika est fermé.',
      color: accent,
      priority: Notifications.AndroidNotificationPriority.MAX,
      vibrate: [0, 250, 250, 250],
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: delaySeconds,
      channelId,
    },
  });
}
