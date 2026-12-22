import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Dose } from '../db/types';
import {
  addDays,
  dayPeriod,
  daysBetween,
  formatCountdown,
  formatCountdownFr,
  formatSinceFr,
  isValidDateKey,
  isValidTime,
  toDateKey,
  weekStart,
} from '../services/dates';
import {
  buildDoseSlots,
  describeFrequencyFr,
  describeSchedule,
  describeScheduleFr,
  maxScheduleDays,
  planScheduleUpdate,
} from '../services/doseSlots';

const medication = { id: 'med1', times: ['08:00', '20:00'], startDate: '2026-03-01', endDate: '2026-03-03' };

describe('dates', () => {
  it('accepts only real calendar dates', () => {
    assert.equal(isValidDateKey('2026-12-31'), true);
    assert.equal(isValidDateKey('2026-02-31'), false);
    assert.equal(isValidDateKey('2026-2-3'), false);
  });

  it('accepts only 24-hour times', () => {
    assert.equal(isValidTime('00:00'), true);
    assert.equal(isValidTime('23:59'), true);
    assert.equal(isValidTime('24:00'), false);
    assert.equal(isValidTime('25:99'), false);
  });

  it('starts weeks on Monday', () => {
    const sunday = new Date(2026, 11, 20, 15);
    assert.equal(toDateKey(weekStart(sunday)), '2026-12-14');
    assert.equal(toDateKey(weekStart(new Date(2026, 11, 14, 1))), '2026-12-14');
  });

  it('counts calendar days', () => {
    assert.equal(daysBetween(new Date(2026, 0, 1, 23), new Date(2026, 0, 2, 1)), 1);
    assert.equal(daysBetween(new Date(2026, 0, 1), new Date(2026, 0, 1, 22)), 0);
  });

  it('formats countdowns', () => {
    const now = new Date(2026, 0, 1, 8, 0);
    assert.equal(formatCountdown(new Date(2026, 0, 1, 8, 5), now), 'in 5 min');
    assert.equal(formatCountdown(new Date(2026, 0, 1, 10, 10), now), 'in 2 h 10 min');
    assert.equal(formatCountdown(new Date(2026, 0, 1, 11, 0), now), 'in 3 h');
    assert.equal(formatCountdown(new Date(2026, 0, 1, 7, 0), now), 'now');
    assert.equal(formatCountdownFr(new Date(2026, 0, 1, 9, 25), now), 'Dans 1h 25min');
    assert.equal(formatCountdownFr(new Date(2026, 0, 1, 7, 0), now), 'Maintenant');
  });

  it('says how long ago a dose became due', () => {
    const now = new Date(2026, 0, 1, 8, 0, 30);
    assert.equal(formatSinceFr(new Date(2026, 0, 1, 8, 0), now), 'maintenant');
    assert.equal(formatSinceFr(new Date(2026, 0, 1, 7, 48), now), 'il y a 12 min');
    assert.equal(formatSinceFr(new Date(2026, 0, 1, 6, 55), now), 'il y a 1h 05min');
    assert.equal(formatSinceFr(new Date(2026, 0, 1, 6, 0), now), 'il y a 2h');
    assert.equal(formatSinceFr(new Date(2026, 0, 1, 9, 0), now), 'maintenant');
  });

  it('groups times like a pill organiser', () => {
    assert.equal(dayPeriod(new Date(2026, 0, 1, 0, 30)), 'early');
    assert.equal(dayPeriod(new Date(2026, 0, 1, 8)), 'morning');
    assert.equal(dayPeriod(new Date(2026, 0, 1, 13)), 'afternoon');
    assert.equal(dayPeriod(new Date(2026, 0, 1, 18)), 'evening');
    assert.equal(dayPeriod(new Date(2026, 0, 1, 22)), 'night');
  });
});

describe('buildDoseSlots', () => {
  it('creates one dose per time per day, with stable ids', () => {
    const slots = buildDoseSlots(medication);
    assert.equal(slots.length, 6);
    assert.equal(slots[0].scheduledAt, new Date(2026, 2, 1, 8, 0).toISOString());
    assert.equal(slots[0].id, `med1_${slots[0].scheduledAt}`);
    assert.deepEqual(buildDoseSlots(medication), slots);
    assert.ok(slots.every((slot) => slot.status === 'pending' && slot.takenAt === null));
  });

  it('never plans more than a year', () => {
    const slots = buildDoseSlots({ ...medication, times: ['08:00'], endDate: '2030-01-01' });
    assert.equal(slots.length, maxScheduleDays);
  });
});

describe('planScheduleUpdate', () => {
  const slots = buildDoseSlots(medication);
  const asDoses = (status: Dose['status'], note: string | null = null) =>
    slots.map((slot) => ({ id: slot.id, scheduledAt: slot.scheduledAt, status, note }));

  it('keeps past doses and removes future ones that are no longer scheduled', () => {
    const now = new Date(2026, 2, 2, 12, 0);
    const next = buildDoseSlots({ ...medication, times: ['09:00'] });
    const plan = planScheduleUpdate(asDoses('pending'), next, now);

    const removed = new Set(plan.remove);
    for (const slot of slots) {
      assert.equal(removed.has(slot.id), slot.scheduledAt >= now.toISOString(), slot.scheduledAt);
    }
    assert.deepEqual(
      plan.insert.map((slot) => slot.scheduledAt),
      [new Date(2026, 2, 3, 9, 0).toISOString()]
    );
  });

  it('never removes a dose that was taken or has a note', () => {
    const now = new Date(2026, 2, 1, 0, 0);
    const empty = planScheduleUpdate(asDoses('taken'), [], now);
    assert.deepEqual(empty.remove, []);
    const noted = planScheduleUpdate(asDoses('pending', 'felt dizzy'), [], now);
    assert.deepEqual(noted.remove, []);
  });

  it('changes nothing when the schedule is the same', () => {
    const plan = planScheduleUpdate(asDoses('pending'), slots, new Date(2026, 2, 1, 0, 0));
    assert.deepEqual(plan, { insert: [], remove: [] });
  });

  it('adds doses when the end date moves later', () => {
    const now = new Date(2026, 2, 2, 12, 0);
    const longer = buildDoseSlots({ ...medication, endDate: '2026-03-04' });
    const plan = planScheduleUpdate(asDoses('pending'), longer, now);
    assert.equal(plan.insert.length, 2);
    assert.deepEqual(plan.remove, []);
  });
});

describe('describeSchedule', () => {
  it('reads naturally', () => {
    assert.match(describeSchedule(['08:00']), /^Once a day at /);
    assert.match(describeSchedule(['08:00', '20:00']), /^Twice a day at .+ and .+$/);
    assert.match(describeSchedule(['08:00', '13:00', '20:00']), /^3 times a day at .+, .+ and .+$/);
    assert.equal(describeFrequencyFr(['08:00', '20:00']), '2 fois par jour');
    assert.equal(describeScheduleFr(['08:00', '20:00']), '2 fois par jour · 08:00 · 20:00');
  });
});

describe('addDays', () => {
  it('crosses month ends', () => {
    assert.equal(toDateKey(addDays(new Date(2026, 0, 31), 1)), '2026-02-01');
  });
});
