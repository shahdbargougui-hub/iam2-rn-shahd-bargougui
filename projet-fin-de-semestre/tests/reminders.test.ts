import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DoseWithMedication } from '../db/types';
import { followUpDelayMs, followUpIdentifier, maxScheduledReminders, planReminders } from '../services/reminderPlan';

function dose(id: string, scheduledAt: Date): DoseWithMedication {
  return {
    id,
    medicationId: 'med1',
    scheduledAt: scheduledAt.toISOString(),
    status: 'pending',
    takenAt: null,
    note: null,
    updatedAt: null,
    name: 'Doliprane',
    dosage: '1 comprimé',
    form: 'tablet',
    instructions: '',
  } as DoseWithMedication;
}

describe('reminder plan', () => {
  const now = new Date(2026, 0, 1, 8, 0).getTime();

  it('reminds at the dose time and again 15 minutes later', () => {
    const plan = planReminders([dose('a', new Date(2026, 0, 1, 9, 0))], now);
    assert.deepEqual(
      plan.map((reminder) => [reminder.identifier, reminder.kind, reminder.at - new Date(2026, 0, 1, 9, 0).getTime()]),
      [
        ['a', 'main', 0],
        [followUpIdentifier('a'), 'followUp', followUpDelayMs],
      ]
    );
  });

  it('keeps the follow-up of a dose whose time has just passed', () => {
    const plan = planReminders([dose('a', new Date(2026, 0, 1, 7, 50))], now);
    assert.deepEqual(
      plan.map((reminder) => reminder.kind),
      ['followUp']
    );
  });

  it('drops reminders that are already in the past', () => {
    assert.equal(planReminders([dose('a', new Date(2026, 0, 1, 7, 0))], now).length, 0);
  });

  it('orders reminders by time and stays within the platform limit', () => {
    const doses = Array.from({ length: 50 }, (_, index) => dose(`d${index}`, new Date(now + (index + 1) * 10 * 60 * 1000)));
    const plan = planReminders(doses, now);
    assert.equal(plan.length, maxScheduledReminders);
    assert.ok(plan.every((reminder, index) => index === 0 || plan[index - 1].at <= reminder.at));
    // Dose d0 at 08:10: main at 08:10, then d1 at 08:20, then d0's follow-up at 08:25.
    assert.deepEqual(
      plan.slice(0, 3).map((reminder) => reminder.identifier),
      ['d0', 'd1', followUpIdentifier('d0')]
    );
  });
});
