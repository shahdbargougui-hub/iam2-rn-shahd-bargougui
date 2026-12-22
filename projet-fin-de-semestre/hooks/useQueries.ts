import { useQuery } from '@tanstack/react-query';
import { expireMissedDoses, listDosesBetween } from '../db/doses';
import { getMedication, listMedications } from '../db/medications';
import { addDays, parseDateKey, weekStart } from '../services/dates';

export const queryKeys = {
  medications: ['medications'] as const,
  doses: ['doses'] as const,
};

export function useMedications() {
  return useQuery({
    queryKey: queryKeys.medications,
    queryFn: () => listMedications(),
  });
}

export function useMedication(id: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.medications, 'one', id],
    queryFn: () => (id ? getMedication(id) : null),
    enabled: Boolean(id),
  });
}

/** Doses for one calendar day, given as YYYY-MM-DD. */
export function useDayDoses(dateKey: string) {
  return useQuery({
    queryKey: [...queryKeys.doses, 'day', dateKey],
    queryFn: async () => {
      await expireMissedDoses();
      const start = parseDateKey(dateKey);
      const end = addDays(start, 1);
      return listDosesBetween(start.toISOString(), end.toISOString());
    },
    staleTime: 0,
  });
}

export function useHistoryDoses(weeks: number) {
  return useQuery({
    queryKey: [...queryKeys.doses, 'history', weeks],
    queryFn: async () => {
      const now = new Date();
      await expireMissedDoses(now);
      const from = addDays(weekStart(now), -7 * (weeks - 1));
      return listDosesBetween(from.toISOString(), now.toISOString());
    },
    staleTime: 0,
  });
}
