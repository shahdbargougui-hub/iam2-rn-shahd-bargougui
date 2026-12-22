import { DoseWithMedication } from '../db/types';

/** A dose that is still not marked as taken gets a second reminder this long after its time. */
export const followUpDelayMs = 15 * 60 * 1000;

// iOS keeps at most 64 scheduled local notifications per app; leave room for a test reminder.
export const maxScheduledReminders = 60;

export type ReminderKind = 'main' | 'followUp';

export type PlannedReminder = {
  identifier: string;
  kind: ReminderKind;
  at: number;
  dose: DoseWithMedication;
};

export function followUpIdentifier(doseId: string): string {
  return `${doseId}-relance`;
}

/**
 * The reminders to keep scheduled for these pending doses: one at each dose's time and one 15 minutes later,
 * only those still in the future, soonest first, within the platform limit.
 */
export function planReminders(doses: DoseWithMedication[], now: number): PlannedReminder[] {
  const planned: PlannedReminder[] = [];
  for (const dose of doses) {
    const at = new Date(dose.scheduledAt).getTime();
    planned.push({ identifier: dose.id, kind: 'main', at, dose });
    planned.push({ identifier: followUpIdentifier(dose.id), kind: 'followUp', at: at + followUpDelayMs, dose });
  }
  return planned
    .filter((reminder) => reminder.at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, maxScheduledReminders);
}
