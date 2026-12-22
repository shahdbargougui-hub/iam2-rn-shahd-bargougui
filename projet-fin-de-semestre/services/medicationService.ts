import { writeTransaction } from '../db';
import { deleteDoses, expireMissedDoses, getDose, insertDoseSlots, listDosesForMedication, listUpcomingPendingDoses, updateDose } from '../db/doses';
import { deleteMedicationRows, getMedication, upsertMedicationRow } from '../db/medications';
import { enqueue } from '../db/syncQueue';
import { Dose, Medication, MedicationInput, normalizeForm } from '../db/types';
import { buildDoseSlots, planScheduleUpdate } from './doseSlots';
import { createId } from './ids';
import { dismissDoseReminders, hasNotificationPermission, syncReminders } from './notifications';
import { followUpDelayMs } from './reminderPlan';
import { requestSync } from './sync';

// How many upcoming doses to plan reminders for; syncReminders keeps within the platform's limit.
const reminderWindow = 60;

let reminderRun: Promise<void> | null = null;
let reminderAgain = false;

/** Schedules reminders for the next doses and removes any that are no longer needed. */
export function refreshReminders(): Promise<void> {
  if (reminderRun) {
    reminderAgain = true;
    return reminderRun;
  }

  reminderRun = (async () => {
    do {
      reminderAgain = false;
      if (!(await hasNotificationPermission())) return;
      // Doses from the last 15 minutes still have a follow-up to come.
      const from = new Date(Date.now() - followUpDelayMs).toISOString();
      const doses = await listUpcomingPendingDoses(from, reminderWindow);
      await syncReminders(doses);
    } while (reminderAgain);
  })()
    .catch((error) => console.warn('reminder refresh failed', error))
    .finally(() => {
      reminderRun = null;
    });

  return reminderRun;
}

function afterLocalChange() {
  void refreshReminders();
  requestSync();
}

export async function createMedication(input: MedicationInput): Promise<Medication> {
  const now = new Date().toISOString();
  const medication: Medication = {
    ...input,
    form: normalizeForm(input.form),
    id: createId(),
    createdAt: now,
    updatedAt: now,
  };

  await writeTransaction(async (db) => {
    await upsertMedicationRow(db, medication);
    await insertDoseSlots(db, buildDoseSlots(medication));
    await enqueue(db, 'medication', medication.id, 'upsert');
  });

  afterLocalChange();
  return medication;
}

/** Saves changes to a medication. Schedule changes apply from now on; past doses keep their history. */
export async function updateMedication(id: string, input: MedicationInput): Promise<Medication> {
  const existing = await getMedication(id);
  if (!existing) throw new Error('Ce médicament n’existe plus.');

  const medication: Medication = {
    ...existing,
    ...input,
    form: normalizeForm(input.form),
    updatedAt: new Date().toISOString(),
  };

  await writeTransaction(async (db) => {
    await upsertMedicationRow(db, medication);
    const plan = planScheduleUpdate(await listDosesForMedication(db, id), buildDoseSlots(medication), new Date());
    await deleteDoses(db, plan.remove);
    await insertDoseSlots(db, plan.insert);
    await enqueue(db, 'medication', id, 'upsert');
  });

  afterLocalChange();
  return medication;
}

export async function deleteMedication(id: string) {
  await writeTransaction(async (db) => {
    await deleteMedicationRows(db, id);
    await enqueue(db, 'medication', id, 'delete');
  });

  afterLocalChange();
}

async function changeDose(id: string, change: (dose: Dose) => Pick<Dose, 'status' | 'takenAt' | 'note'>) {
  await writeTransaction(async (db) => {
    const dose = await getDose(id, db);
    if (!dose) throw new Error('Cette prise n’existe plus.');
    await updateDose(db, id, change(dose));
    await enqueue(db, 'dose', id, 'upsert');
  });
}

export async function takeDose(id: string) {
  await changeDose(id, (dose) => ({
    status: 'taken',
    takenAt: dose.status === 'taken' && dose.takenAt ? dose.takenAt : new Date().toISOString(),
    note: dose.note,
  }));
  void dismissDoseReminders(id);
  afterLocalChange();
}

/** Marks a taken dose as not taken. It shows as missed again once its time has passed. */
export async function undoDose(id: string) {
  await changeDose(id, (dose) => ({ status: 'pending', takenAt: null, note: dose.note }));
  await expireMissedDoses();
  afterLocalChange();
}

export async function saveDoseNote(id: string, note: string) {
  const trimmed = note.trim();
  await changeDose(id, (dose) => ({ status: dose.status, takenAt: dose.takenAt, note: trimmed || null }));
  requestSync();
}
