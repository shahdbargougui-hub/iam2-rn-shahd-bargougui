import { DoseStatus } from '../db/types';
import { addDays, startOfDay, toDateKey, weekStart } from './dates';

type SettledDose = {
  medicationId: string;
  name: string;
  dosage: string;
  scheduledAt: string;
  status: DoseStatus;
  takenAt?: string | null;
};

export type Tally = {
  taken: number;
  missed: number;
  /** Whole percent, or null when nothing was due. */
  rate: number | null;
};

export type WeekTally = Tally & { start: Date };

export type MedicationTally = Tally & { medicationId: string; name: string; dosage: string };

export type TimingBreakdown = {
  onTime: number;
  late: number;
  missed: number;
};

function rateOf(taken: number, missed: number): number | null {
  const total = taken + missed;
  return total === 0 ? null : Math.round((taken / total) * 100);
}

function tally(doses: SettledDose[]): Tally {
  let taken = 0;
  let missed = 0;
  for (const dose of doses) {
    if (dose.status === 'taken') taken += 1;
    if (dose.status === 'missed') missed += 1;
  }
  return { taken, missed, rate: rateOf(taken, missed) };
}

export function overallAdherence(doses: SettledDose[]): Tally {
  return tally(doses);
}

const onTimeToleranceMs = 30 * 60 * 1000;

/** Breaks down settled doses into taken on time, taken late (> 30 min after schedule), and missed. */
export function timingBreakdown(doses: SettledDose[], toleranceMs: number = onTimeToleranceMs): TimingBreakdown {
  let onTime = 0;
  let late = 0;
  let missed = 0;

  for (const dose of doses) {
    if (dose.status === 'missed') {
      missed += 1;
    } else if (dose.status === 'taken') {
      if (!dose.takenAt) {
        onTime += 1;
        continue;
      }
      const delay = new Date(dose.takenAt).getTime() - new Date(dose.scheduledAt).getTime();
      if (delay > toleranceMs) late += 1;
      else onTime += 1;
    }
  }

  return { onTime, late, missed };
}

/** One entry per week, oldest first, including weeks with nothing due. */
export function weeklyAdherence(doses: SettledDose[], weeks: number, now: Date): WeekTally[] {
  const current = weekStart(now);
  const result: WeekTally[] = [];

  for (let index = weeks - 1; index >= 0; index--) {
    const start = addDays(current, -7 * index);
    const end = addDays(start, 7);
    const inWeek = doses.filter((dose) => {
      const at = new Date(dose.scheduledAt);
      return at >= start && at < end;
    });
    result.push({ start, ...tally(inWeek) });
  }

  return result;
}

export function medicationAdherence(doses: SettledDose[]): MedicationTally[] {
  const groups = new Map<string, SettledDose[]>();
  for (const dose of doses) {
    const list = groups.get(dose.medicationId) ?? [];
    list.push(dose);
    groups.set(dose.medicationId, list);
  }

  return [...groups.entries()]
    .map(([medicationId, list]) => ({
      medicationId,
      name: list[0].name,
      dosage: list[0].dosage,
      ...tally(list),
    }))
    .filter((entry) => entry.rate !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Days in a row, ending today, on which every dose that was due was taken.
 * Today counts once it has a dose taken and none missed; a day with nothing
 * due ends the streak.
 */
export function currentStreak(doses: SettledDose[], now: Date): number {
  const byDay = new Map<string, Tally>();
  for (const dose of doses) {
    if (dose.status === 'pending') continue;
    const key = toDateKey(new Date(dose.scheduledAt));
    const entry = byDay.get(key) ?? { taken: 0, missed: 0, rate: null };
    if (dose.status === 'taken') entry.taken += 1;
    if (dose.status === 'missed') entry.missed += 1;
    byDay.set(key, entry);
  }

  let streak = 0;
  let day = startOfDay(now);

  for (let guard = 0; guard < 3660; guard++) {
    const entry = byDay.get(toDateKey(day));
    const isToday = guard === 0;

    if (!entry || entry.taken + entry.missed === 0) {
      if (isToday) {
        day = addDays(day, -1);
        continue;
      }
      break;
    }
    if (entry.missed > 0) break;

    streak += 1;
    day = addDays(day, -1);
  }

  return streak;
}
