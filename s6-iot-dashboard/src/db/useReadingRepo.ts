import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';

import { readingRepo } from '@/db/readingRepo';

/** Returns a reading repository bound to the active SQLite database. */
export function useReadingRepo() {
  const db = useSQLiteContext();
  return useMemo(() => readingRepo(db), [db]);
}
