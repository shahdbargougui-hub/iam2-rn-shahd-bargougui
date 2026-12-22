import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { defaultShouldDehydrateQuery, QueryClient, type Query } from '@tanstack/react-query';

export const ONE_DAY = 1000 * 60 * 60 * 24;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: ONE_DAY,
      retry: 2,
    },
  },
});

export const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'shop-query-cache',
});

// Change this value when the shape of the cached data changes: the old cache is discarded.
export const CACHE_BUSTER = 's5-v1';

// 'me' depends on the token, 'cart' already lives in SQLite, 'reminders' belong to the phone:
// none of them goes to AsyncStorage.
const NOT_PERSISTED = ['me', 'cart', 'reminders'];

export function shouldPersistQuery(query: Query): boolean {
  return defaultShouldDehydrateQuery(query) && !NOT_PERSISTED.includes(String(query.queryKey[0]));
}
