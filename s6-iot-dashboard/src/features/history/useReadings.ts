import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { readingRepo, type ReadingRow, type ReadingStats } from '@/db/readingRepo';

const HISTORY_SIZE = 50;

export function useReadings() {
  const db = useSQLiteContext();
  const [readings, setReadings] = useState<ReadingRow[]>([]);
  const [stats, setStats] = useState<ReadingStats>({ n: 0, min: null, max: null, avg: null });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState<number>(0);

  useEffect(() => {
    let isCurrent = true;

    const load = async () => {
      try {
        const repo = readingRepo(db);
        const [rows, summary] = await Promise.all([repo.latest(HISTORY_SIZE), repo.stats()]);
        if (isCurrent) {
          setReadings(rows);
          setStats(summary);
          setError(null);
        }
      } catch (e) {
        console.error(e);
        if (isCurrent) {
          setError('Lecture de la base impossible.');
        }
      } finally {
        if (isCurrent) {
          setIsLoading(false);
        }
      }
    };

    load();

    // Cleanup: a slow answer from an older effect must not overwrite a newer one.
    return () => {
      isCurrent = false;
    };
  }, [db, reloadCount]);

  // Changing reloadCount changes a dependency, so the effect runs again.
  const reload = () => setReloadCount((count) => count + 1);

  const clear = async () => {
    try {
      await readingRepo(db).clear();
      reload();
    } catch (e) {
      console.error(e);
      setError('Suppression impossible.');
    }
  };

  return { readings, stats, isLoading, error, reload, clear };
}
