import { writeTransaction } from '../db';
import { insertDoseSlots, updateDose } from '../db/doses';
import { upsertMedicationRow } from '../db/medications';
import { enqueue } from '../db/syncQueue';
import { Medication } from '../db/types';
import { addDays, startOfDay, toDateKey } from './dates';
import { buildDoseSlots } from './doseSlots';
import { createId } from './ids';
import { refreshReminders } from './medicationService';
import { sampleMedications } from './sampleMedications';
import { requestSync } from './sync';

/** Ajoute cinq traitements d’exemple avec deux semaines d’historique (builds de développement). */
export async function loadSampleData() {
  const now = new Date();
  const today = startOfDay(now);
  const startDate = toDateKey(addDays(today, -14));
  const endDate = toDateKey(addDays(today, 6));
  const stamp = now.toISOString();

  for (const [index, sample] of sampleMedications.entries()) {
    const medication: Medication = {
      id: createId(),
      name: sample.name,
      dosage: sample.dosage,
      form: sample.form,
      times: sample.times,
      notes: sample.notes,
      startDate,
      endDate,
      createdAt: stamp,
      updatedAt: stamp,
    };

    await writeTransaction(async (db) => {
      await upsertMedicationRow(db, medication);
      await enqueue(db, 'medication', medication.id, 'upsert');

      const slots = buildDoseSlots(medication);
      await insertDoseSlots(db, slots);

      for (const [slotIndex, slot] of slots.entries()) {
        if (new Date(slot.scheduledAt).getTime() >= now.getTime()) continue;
        const missed = (slotIndex + index) % 5 === 0;
        const late = !missed && (slotIndex + index) % 4 === 0;
        const takenAt = missed
          ? null
          : late
            ? new Date(new Date(slot.scheduledAt).getTime() + 50 * 60 * 1000).toISOString()
            : slot.scheduledAt;

        await updateDose(db, slot.id, {
          status: missed ? 'missed' : 'taken',
          takenAt,
          note: null,
        });
        if (!missed) await enqueue(db, 'dose', slot.id, 'upsert');
      }
    });
  }

  void refreshReminders();
  requestSync();
}
