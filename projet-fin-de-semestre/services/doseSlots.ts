import { Dose, DoseInsert, Medication } from '../db/types';
import { addDays, formatClock, parseDateKey } from './dates';

export const maxScheduleDays = 366;

export function buildDoseSlots(medication: Pick<Medication, 'id' | 'times' | 'startDate' | 'endDate'>): DoseInsert[] {
  const first = parseDateKey(medication.startDate);
  const last = parseDateKey(medication.endDate);
  const slots: DoseInsert[] = [];

  for (let offset = 0; offset < maxScheduleDays; offset++) {
    const day = addDays(first, offset);
    if (day > last) break;

    for (const time of medication.times) {
      const [hours, minutes] = time.split(':').map(Number);
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
      const scheduledAt = at.toISOString();

      slots.push({
        id: `${medication.id}_${scheduledAt}`,
        medicationId: medication.id,
        scheduledAt,
        status: 'pending',
        takenAt: null,
      });
    }
  }

  return slots;
}

/**
 * Works out how a schedule change affects existing doses. Changes apply from
 * `now` on: past doses stay as history, and a dose that was taken or has a note
 * is never removed.
 */
export function planScheduleUpdate(
  existing: Pick<Dose, 'id' | 'scheduledAt' | 'status' | 'note'>[],
  nextSlots: DoseInsert[],
  now: Date
): { insert: DoseInsert[]; remove: string[] } {
  const nowIso = now.toISOString();
  const nextIds = new Set(nextSlots.map((slot) => slot.id));
  const existingIds = new Set(existing.map((dose) => dose.id));

  const remove = existing
    .filter((dose) => dose.scheduledAt >= nowIso && dose.status !== 'taken' && !dose.note && !nextIds.has(dose.id))
    .map((dose) => dose.id);

  const insert = nextSlots.filter((slot) => slot.scheduledAt >= nowIso && !existingIds.has(slot.id));

  return { insert, remove };
}

const frequencyWords = ['Once', 'Twice'];

function joinWithAnd(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** "Twice a day at 08:00 and 20:00" */
export function describeSchedule(times: string[]): string {
  if (times.length === 0) return 'No times set';
  const frequency = frequencyWords[times.length - 1] ?? `${times.length} times`;
  return `${frequency} a day at ${joinWithAnd(times.map(formatClock))}`;
}

/** "2 fois par jour" */
export function describeFrequencyFr(times: string[]): string {
  if (times.length === 0) return 'Aucune heure définie';
  return times.length === 1 ? '1 fois par jour' : `${times.length} fois par jour`;
}

/** "2 fois par jour · 08:00 · 20:00" */
export function describeScheduleFr(times: string[]): string {
  if (times.length === 0) return 'Aucune heure définie';
  return `${describeFrequencyFr(times)} · ${times.map(formatClock).join(' · ')}`;
}
