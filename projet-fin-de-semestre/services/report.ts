import { Medication } from '../db/types';
import { MedicationTally, Tally } from './adherence';
import { formatDate, parseDateKey } from './dates';
import { describeScheduleFr } from './doseSlots';

type ReportInput = {
  from: Date;
  to: Date;
  overall: Tally;
  byMedication: MedicationTally[];
  medications: Medication[];
  today: string;
};

function percent(tally: Tally): string {
  return tally.rate === null ? 'aucune prise prévue' : `${tally.rate}%`;
}

/** Bilan texte partageable avec un médecin ou un pharmacien. */
export function buildAdherenceReport(input: ReportInput): string {
  const lines: string[] = [];
  lines.push('Bilan d’observance Medika');
  lines.push(`Du ${formatDate(input.from)} au ${formatDate(input.to)}`);
  lines.push('');
  lines.push(
    `Prises effectuées : ${percent(input.overall)} (${input.overall.taken} prises, ${input.overall.missed} manquées)`
  );

  if (input.byMedication.length > 0) {
    lines.push('');
    lines.push('Par médicament');
    for (const entry of input.byMedication) {
      lines.push(`- ${entry.name} ${entry.dosage} : ${percent(entry)} (${entry.taken} sur ${entry.taken + entry.missed})`);
    }
  }

  const current = input.medications.filter((medication) => medication.endDate >= input.today);
  if (current.length > 0) {
    lines.push('');
    lines.push('Traitements en cours');
    for (const medication of current) {
      const until = formatDate(parseDateKey(medication.endDate));
      const notes = medication.notes ? ` — ${medication.notes}` : '';
      lines.push(`- ${medication.name} ${medication.dosage} · ${describeScheduleFr(medication.times)}, jusqu’au ${until}${notes}`);
    }
  }

  return lines.join('\n');
}
