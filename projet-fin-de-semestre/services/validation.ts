import { MedicationForm, MedicationInput, normalizeForm } from '../db/types';
import { addDays, daysBetween, isValidDateKey, isValidTime, parseDateKey, startOfDay, toDateKey } from './dates';
import { maxScheduleDays } from './doseSlots';

// Mirrors the limits enforced by firestore.rules.
export const limits = {
  name: 120,
  dosage: 60,
  notes: 1000,
  doseNote: 500,
  timesPerDay: 6,
} as const;

export const presetTimes = ['08:00', '20:00', '13:00', '18:00', '22:00', '06:00'];

export type MedicationDraft = Omit<MedicationInput, 'form'> & { form: MedicationForm };

export type DraftErrors = Partial<Record<keyof MedicationDraft, string>>;

export function emptyDraft(today: Date = new Date(), name = ''): MedicationDraft {
  const start = startOfDay(today);
  return {
    name,
    dosage: '',
    form: 'capsule',
    times: ['08:00'],
    startDate: toDateKey(start),
    endDate: toDateKey(addDays(start, 29)),
    notes: '',
  };
}

export function validateMedication(draft: Omit<MedicationDraft, 'form'> & { form?: MedicationForm }): DraftErrors {
  const errors: DraftErrors = {};
  const name = draft.name.trim();
  const dosage = draft.dosage.trim();

  if (!name) errors.name = 'Enter the name of the medicine.';
  else if (name.length > limits.name) errors.name = `Use ${limits.name} characters or fewer.`;

  if (!dosage) errors.dosage = 'Enter how much to take, for example 500 mg or 1 tablet.';
  else if (dosage.length > limits.dosage) errors.dosage = `Use ${limits.dosage} characters or fewer.`;

  if (draft.times.length === 0) errors.times = 'Add at least one time.';
  else if (draft.times.some((time) => !isValidTime(time))) errors.times = 'Choose a time for every dose.';
  else if (new Set(draft.times).size !== draft.times.length) errors.times = 'Two doses are set for the same time.';

  if (!isValidDateKey(draft.startDate)) errors.startDate = 'Choose a start date.';
  if (!isValidDateKey(draft.endDate)) errors.endDate = 'Choose an end date.';

  if (!errors.startDate && !errors.endDate) {
    const length = daysBetween(parseDateKey(draft.startDate), parseDateKey(draft.endDate));
    if (length < 0) errors.endDate = 'The end date is before the start date.';
    else if (length >= maxScheduleDays) errors.endDate = 'Choose an end date within one year of the start date.';
  }

  if (draft.notes.trim().length > limits.notes) errors.notes = `Use ${limits.notes} characters or fewer.`;

  return errors;
}

export function validateMedicationFr(draft: Omit<MedicationDraft, 'form'> & { form?: MedicationForm }): DraftErrors {
  const errors: DraftErrors = {};
  const name = draft.name.trim();
  const dosage = draft.dosage.trim();

  if (!name) errors.name = 'Entrez le nom du médicament.';
  else if (name.length > limits.name) errors.name = `Maximum ${limits.name} caractères.`;

  if (!dosage) errors.dosage = 'Entrez le dosage, par exemple 500 mg ou 1 comprimé.';
  else if (dosage.length > limits.dosage) errors.dosage = `Maximum ${limits.dosage} caractères.`;

  if (draft.times.length === 0) errors.times = 'Ajoutez au moins une heure de prise.';
  else if (draft.times.some((time) => !isValidTime(time))) errors.times = 'Choisissez une heure valide pour chaque prise.';
  else if (new Set(draft.times).size !== draft.times.length) errors.times = 'Deux prises ont la même heure.';

  if (!isValidDateKey(draft.startDate)) errors.startDate = 'Choisissez une date de début.';
  if (!isValidDateKey(draft.endDate)) errors.endDate = 'Choisissez une date de fin.';

  if (!errors.startDate && !errors.endDate) {
    const length = daysBetween(parseDateKey(draft.startDate), parseDateKey(draft.endDate));
    if (length < 0) errors.endDate = 'La date de fin précède la date de début.';
    else if (length >= maxScheduleDays) errors.endDate = 'Choisissez une date de fin dans l’année suivant le début.';
  }

  if (draft.notes.trim().length > limits.notes) errors.notes = `Maximum ${limits.notes} caractères.`;

  return errors;
}

export function toMedicationInput(draft: Omit<MedicationDraft, 'form'> & { form?: MedicationForm }): MedicationInput {
  return {
    name: draft.name.trim(),
    dosage: draft.dosage.trim(),
    form: normalizeForm(draft.form),
    times: [...draft.times].sort(),
    startDate: draft.startDate,
    endDate: draft.endDate,
    notes: draft.notes.trim(),
  };
}

export function sameDraft(a: MedicationDraft, b: MedicationDraft): boolean {
  return JSON.stringify(toMedicationInput(a)) === JSON.stringify(toMedicationInput(b));
}
