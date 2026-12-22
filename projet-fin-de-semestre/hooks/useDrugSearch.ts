import { useQuery } from '@tanstack/react-query';
import { searchDrugLabels } from '../services/api';

export function useDrugSearch(term: string) {
  const name = term.trim();

  return useQuery({
    queryKey: ['drug-search', name.toLowerCase()],
    queryFn: () => searchDrugLabels(name),
    enabled: name.length >= 2,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60,
  });
}
