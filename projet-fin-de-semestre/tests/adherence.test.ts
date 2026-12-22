import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DoseStatus } from '../db/types';
import { currentStreak, medicationAdherence, overallAdherence, timingBreakdown, weeklyAdherence } from '../services/adherence';
import { emptyDraft, toMedicationInput, validateMedication, validateMedicationFr } from '../services/validation';

function dose(day: number, hour: number, status: DoseStatus, medicationId = 'a') {
  return {
    medicationId,
    name: medicationId === 'a' ? 'Metformin' : 'Lisinopril',
    dosage: '10 mg',
    scheduledAt: new Date(2026, 11, day, hour).toISOString(),
    status,
  };
}

describe('adherence', () => {
  const doses = [
    dose(14, 8, 'taken'),
    dose(15, 8, 'missed'),
    dose(16, 8, 'taken', 'b'),
    dose(20, 8, 'taken'),
    dose(20, 20, 'pending'),
  ];

  it('ignores doses that are not due yet', () => {
    assert.deepEqual(overallAdherence(doses), { taken: 3, missed: 1, rate: 75 });
  });

  it('returns every week, oldest first, with null when nothing was due', () => {
    const weeks = weeklyAdherence(doses, 3, new Date(2026, 11, 20, 21));
    assert.equal(weeks.length, 3);
    assert.equal(weeks[0].rate, null);
    assert.equal(weeks[1].rate, null);
    assert.deepEqual({ taken: weeks[2].taken, missed: weeks[2].missed, rate: weeks[2].rate }, { taken: 3, missed: 1, rate: 75 });
  });

  it('splits by medication', () => {
    const result = medicationAdherence(doses);
    assert.deepEqual(
      result.map((entry) => [entry.name, entry.rate]),
      [
        ['Lisinopril', 100],
        ['Metformin', 67],
      ]
    );
  });

  it('counts days in a row with every due dose taken', () => {
    const run = [dose(17, 8, 'taken'), dose(18, 8, 'taken'), dose(19, 8, 'taken'), dose(19, 20, 'taken')];
    assert.equal(currentStreak(run, new Date(2026, 11, 20, 7)), 3, 'today has nothing due yet');
    assert.equal(currentStreak([...run, dose(20, 8, 'taken')], new Date(2026, 11, 20, 9)), 4);
    assert.equal(currentStreak([...run, dose(20, 8, 'missed')], new Date(2026, 11, 20, 11)), 0);
    assert.equal(currentStreak([dose(16, 8, 'taken'), dose(18, 8, 'taken')], new Date(2026, 11, 18, 9)), 1, 'a gap ends the streak');
  });

  it('breaks down taken doses into on-time, late, and missed', () => {
    const sample = [
      { ...dose(14, 8, 'taken'), takenAt: new Date(2026, 11, 14, 8, 10).toISOString() },
      { ...dose(15, 8, 'taken'), takenAt: new Date(2026, 11, 15, 9, 0).toISOString() },
      dose(16, 8, 'missed'),
      dose(17, 8, 'pending'),
    ];
    assert.deepEqual(timingBreakdown(sample), { onTime: 1, late: 1, missed: 1 });
  });
});

describe('validateMedication', () => {
  const today = new Date(2026, 11, 20);

  it('accepts a complete draft', () => {
    const draft = { ...emptyDraft(today), name: 'Metformin', dosage: '500 mg' };
    assert.deepEqual(validateMedication(draft), {});
  });

  it('explains what is missing or wrong', () => {
    const errors = validateMedication({
      ...emptyDraft(today),
      times: ['08:00', '08:00'],
      endDate: '2026-12-01',
    });
    assert.ok(errors.name);
    assert.ok(errors.dosage);
    assert.match(errors.times ?? '', /same time/);
    assert.match(errors.endDate ?? '', /before the start/);
  });

  it('limits a schedule to one year', () => {
    const errors = validateMedication({ ...emptyDraft(today), name: 'A', dosage: '1', endDate: '2027-12-31' });
    assert.match(errors.endDate ?? '', /one year/);
  });

  it('trims text and sorts times when saving', () => {
    const input = toMedicationInput({ ...emptyDraft(today), name: '  Metformin ', dosage: ' 500 mg', times: ['20:00', '08:00'] });
    assert.equal(input.name, 'Metformin');
    assert.equal(input.dosage, '500 mg');
    assert.equal(input.form, 'capsule');
    assert.deepEqual(input.times, ['08:00', '20:00']);
  });

  it('returns French validation errors for empty or invalid fields', () => {
    const errors = validateMedicationFr({ ...emptyDraft(today), endDate: '2026-12-01' });
    assert.ok(errors.name);
    assert.ok(errors.dosage);
    assert.match(errors.endDate ?? '', /précède/);
  });
});
