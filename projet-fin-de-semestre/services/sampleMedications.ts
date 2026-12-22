import type { MedicationForm } from '../db/types';

export type SampleMedication = {
  name: string;
  dosage: string;
  form: MedicationForm;
  times: string[];
  notes: string;
};

export const sampleMedications: SampleMedication[] = [
  {
    name: 'Amoxicilline',
    dosage: '500 mg',
    form: 'capsule',
    times: ['08:00', '20:00'],
    notes: 'À prendre pendant le repas avec un grand verre d’eau.',
  },
  {
    name: 'Paracétamol',
    dosage: '1 g',
    form: 'tablet',
    times: ['13:00', '20:00'],
    notes: 'En cas de douleur ou fièvre. Espacer les prises d’au moins 4h.',
  },
  {
    name: 'Vitamine D3',
    dosage: '1000 UI',
    form: 'tablet',
    times: ['09:00'],
    notes: 'Prendre le matin avec un repas.',
  },
  {
    name: 'Oméprazole',
    dosage: '20 mg',
    form: 'capsule',
    times: ['07:30'],
    notes: 'À prendre avant le petit-déjeuner.',
  },
  {
    name: 'Metformine',
    dosage: '500 mg',
    form: 'pillbox',
    times: ['08:00', '20:00'],
    notes: 'Prendre au cours des repas.',
  },
];
