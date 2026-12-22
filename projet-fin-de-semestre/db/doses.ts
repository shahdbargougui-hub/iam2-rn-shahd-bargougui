import { Database, getDatabase } from './index';
import { Dose, DoseInsert, DoseStatus, DoseWithMedication, normalizeForm } from './types';

const doseQuery = `
  SELECT d.id, d.medicationId, d.scheduledAt, d.status, d.takenAt, d.note, d.updatedAt,
         m.name, m.dosage, m.form, m.notes AS instructions
  FROM doses d
  JOIN medications m ON m.id = d.medicationId
`;

export const missedAfterMs = 2 * 60 * 60 * 1000;

function mapWithMedication(row: Omit<DoseWithMedication, 'form'> & { form?: string | null }): DoseWithMedication {
  return {
    ...row,
    form: normalizeForm(row.form),
  };
}

export async function expireMissedDoses(now: Date = new Date()) {
  const db = await getDatabase();
  const cutoff = new Date(now.getTime() - missedAfterMs).toISOString();
  await db.runAsync(`UPDATE doses SET status = 'missed' WHERE status = 'pending' AND scheduledAt < ?`, [cutoff]);
}

export async function listDosesBetween(fromIso: string, toIso: string): Promise<DoseWithMedication[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Omit<DoseWithMedication, 'form'> & { form?: string | null }>(
    `${doseQuery} WHERE d.scheduledAt >= ? AND d.scheduledAt < ? ORDER BY d.scheduledAt, m.name COLLATE NOCASE`,
    [fromIso, toIso]
  );
  return rows.map(mapWithMedication);
}

export async function listUpcomingPendingDoses(fromIso: string, limit: number): Promise<DoseWithMedication[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Omit<DoseWithMedication, 'form'> & { form?: string | null }>(
    `${doseQuery} WHERE d.status = 'pending' AND d.scheduledAt > ? ORDER BY d.scheduledAt LIMIT ?`,
    [fromIso, limit]
  );
  return rows.map(mapWithMedication);
}

export async function getDose(id: string, db?: Database): Promise<Dose | null> {
  const database = db ?? (await getDatabase());
  return database.getFirstAsync<Dose>(
    'SELECT id, medicationId, scheduledAt, status, takenAt, note, updatedAt FROM doses WHERE id = ?',
    [id]
  );
}

export async function listDosesForMedication(db: Database, medicationId: string): Promise<Dose[]> {
  return db.getAllAsync<Dose>(
    'SELECT id, medicationId, scheduledAt, status, takenAt, note, updatedAt FROM doses WHERE medicationId = ?',
    [medicationId]
  );
}

export async function insertDoseSlots(db: Database, doses: DoseInsert[]) {
  for (const dose of doses) {
    await db.runAsync(
      'INSERT OR IGNORE INTO doses (id, medicationId, scheduledAt, status, takenAt) VALUES (?, ?, ?, ?, ?)',
      [dose.id, dose.medicationId, dose.scheduledAt, dose.status, dose.takenAt]
    );
  }
}

export async function deleteDoses(db: Database, ids: string[]) {
  for (const id of ids) {
    await db.runAsync('DELETE FROM doses WHERE id = ?', [id]);
  }
}

export async function updateDose(
  db: Database,
  id: string,
  change: { status: DoseStatus; takenAt: string | null; note: string | null }
) {
  await db.runAsync('UPDATE doses SET status = ?, takenAt = ?, note = ?, updatedAt = ? WHERE id = ?', [
    change.status,
    change.takenAt,
    change.note,
    new Date().toISOString(),
    id,
  ]);
}

/**
 * Writes a dose that came from the cloud. Returns true when the local row changed.
 * Skips doses whose medication is not on this device.
 */
export async function applyRemoteDose(db: Database, dose: Dose): Promise<boolean> {
  const medication = await db.getFirstAsync<{ id: string }>('SELECT id FROM medications WHERE id = ?', [
    dose.medicationId,
  ]);
  if (!medication) return false;

  const current = await getDose(dose.id, db);
  if (
    current &&
    current.status === dose.status &&
    current.takenAt === dose.takenAt &&
    (current.note ?? null) === (dose.note ?? null)
  ) {
    return false;
  }

  await db.runAsync(
    `INSERT INTO doses (id, medicationId, scheduledAt, status, takenAt, note, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       status = excluded.status,
       takenAt = excluded.takenAt,
       note = excluded.note,
       updatedAt = excluded.updatedAt`,
    [dose.id, dose.medicationId, dose.scheduledAt, dose.status, dose.takenAt, dose.note, dose.updatedAt]
  );
  return true;
}
