import { Database, getDatabase } from './index';
import { Medication, normalizeForm } from './types';

type MedicationRow = Omit<Medication, 'times' | 'updatedAt' | 'form'> & {
  times: string;
  form: string | null;
  updatedAt: string | null;
};

const columns = 'id, name, dosage, form, times, startDate, endDate, notes, createdAt, updatedAt';

function fromRow(row: MedicationRow): Medication {
  let times: string[] = [];
  try {
    times = JSON.parse(row.times) as string[];
  } catch {
    times = [];
  }
  return {
    ...row,
    form: normalizeForm(row.form),
    times,
    updatedAt: row.updatedAt ?? row.createdAt,
  };
}

export async function listMedications(db?: Database): Promise<Medication[]> {
  const database = db ?? (await getDatabase());
  const rows = await database.getAllAsync<MedicationRow>(
    `SELECT ${columns} FROM medications ORDER BY name COLLATE NOCASE`
  );
  return rows.map(fromRow);
}

export async function getMedication(id: string, db?: Database): Promise<Medication | null> {
  const database = db ?? (await getDatabase());
  const row = await database.getFirstAsync<MedicationRow>(`SELECT ${columns} FROM medications WHERE id = ?`, [id]);
  return row ? fromRow(row) : null;
}

export async function upsertMedicationRow(db: Database, medication: Medication) {
  await db.runAsync(
    `INSERT INTO medications (id, name, dosage, form, times, startDate, endDate, notes, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       dosage = excluded.dosage,
       form = excluded.form,
       times = excluded.times,
       startDate = excluded.startDate,
       endDate = excluded.endDate,
       notes = excluded.notes,
       updatedAt = excluded.updatedAt`,
    [
      medication.id,
      medication.name,
      medication.dosage,
      normalizeForm(medication.form),
      JSON.stringify(medication.times),
      medication.startDate,
      medication.endDate,
      medication.notes,
      medication.createdAt,
      medication.updatedAt,
    ]
  );
}

/** Deletes a medication and its doses. Doses are removed explicitly rather than relying on the cascade. */
export async function deleteMedicationRows(db: Database, id: string) {
  await db.runAsync('DELETE FROM doses WHERE medicationId = ?', [id]);
  await db.runAsync('DELETE FROM medications WHERE id = ?', [id]);
}
