/**
 * Web shim for useReadings – works without SQLiteProvider/expo-sqlite.
 * Reads from the in-memory readingRepo (web shim).
 */
import { useEffect, useState } from 'react';

import { readingRepo, type ReadingRow, type ReadingStats } from '@/db/readingRepo.web';

const HISTORY_SIZE = 50;

// Use a singleton null db token on web – the web readingRepo ignores it.
const WEB_DB = null;

export function useReadings() {
  const [readings, setReadings] = useState<ReadingRow[]>([]);
  const [stats, setStats] = useState<ReadingStats>({ n: 0, min: null, max: null, avg: null });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState<number>(0);

  useEffect(() => {
    let isCurrent = true;

    const load = async () => {
      try {
        const repo = readingRepo(WEB_DB);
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

    return () => {
      isCurrent = false;
    };
  }, [reloadCount]);

  const reload = () => setReloadCount((count) => count + 1);

  const clear = async () => {
    try {
      await readingRepo(WEB_DB).clear();
      reload();
    } catch (e) {
      console.error(e);
      setError('Suppression impossible.');
    }
  };

  return { readings, stats, isLoading, error, reload, clear };
}
