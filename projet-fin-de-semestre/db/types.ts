export type DoseStatus = 'pending' | 'taken' | 'missed';

export type MedicationForm = 'capsule' | 'tablet' | 'bottle' | 'pillbox';

const validForms: MedicationForm[] = ['capsule', 'tablet', 'bottle', 'pillbox'];

export function normalizeForm(value: unknown): MedicationForm {
  return typeof value === 'string' && validForms.includes(value as MedicationForm)
    ? (value as MedicationForm)
    : 'capsule';
}

export type MedicationInput = {
  name: string;
  dosage: string;
  form?: MedicationForm;
  times: string[];
  startDate: string;
  endDate: string;
  notes: string;
};

export type Medication = Omit<MedicationInput, 'form'> & {
  id: string;
  form: MedicationForm;
  createdAt: string;
  updatedAt: string;
};

export type DoseInsert = {
  id: string;
  medicationId: string;
  scheduledAt: string;
  status: DoseStatus;
  takenAt: string | null;
};

export type Dose = DoseInsert & {
  note: string | null;
  updatedAt: string | null;
};

export type DoseWithMedication = Dose & {
  name: string;
  dosage: string;
  form: MedicationForm;
  instructions: string;
};

export type SyncEntity = 'medication' | 'dose';
export type SyncOp = 'upsert' | 'delete';

export type QueueItem = {
  id: number;
  entity: SyncEntity;
  entityId: string;
  op: SyncOp;
  queuedAt: string;
  attempts: number;
  lastError: string | null;
};
