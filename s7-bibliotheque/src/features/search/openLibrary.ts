import { useQuery } from '@tanstack/react-query';

export type SearchResult = { key: string; title: string; author: string; year: number | null };

type ApiResponse = {
  docs: { key: string; title: string; author_name?: string[]; first_publish_year?: number }[];
};

export async function searchBooks(title: string, signal?: AbortSignal): Promise<SearchResult[]> {
  const params = [
    `title=${encodeURIComponent(title)}`,
    'fields=key,title,author_name,first_publish_year',
    'limit=20',
  ].join('&');
  const response = await fetch(`https://openlibrary.org/search.json?${params}`, { signal });
  if (!response.ok) throw new Error(`Open Library: HTTP ${response.status}`);
  const { docs } = (await response.json()) as ApiResponse;
  return docs.map((d) => ({
    key: d.key,
    title: d.title,
    author: d.author_name?.join(', ') ?? 'Auteur inconnu',
    year: d.first_publish_year ?? null,
  }));
}

export function useBookSearch(title: string) {
  return useQuery({
    queryKey: ['open-library', title],
    queryFn: ({ signal }) => searchBooks(title, signal),
    enabled: title.length > 0,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}
