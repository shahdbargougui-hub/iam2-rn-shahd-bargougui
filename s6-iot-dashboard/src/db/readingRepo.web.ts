/**
 * Web shim for readingRepo – uses an in-memory array instead of SQLite
 * (expo-sqlite / wa-sqlite.wasm is not available in a browser bundle).
 */

export type ReadingRow = {
  id: number;
  temperature: number;
  humidity: number;
  received_at: number;
};

export type ReadingStats = {
  n: number;
  min: number | null;
  max: number | null;
  avg: number | null;
};

type NewReading = { t: number; h: number; receivedAt: number };

const MAX_ROWS = 500;
let store: ReadingRow[] = [];
let nextId = 1;

function computeStats(): ReadingStats {
  if (store.length === 0) return { n: 0, min: null, max: null, avg: null };
  const temps = store.map((r) => r.temperature);
  return {
    n: store.length,
    min: Math.min(...temps),
    max: Math.max(...temps),
    avg: temps.reduce((a, b) => a + b, 0) / temps.length,
  };
}

/** Web stub — db argument is ignored (no SQLite on web). */
export const readingRepo = (_db: unknown) => ({
  add: async (reading: NewReading): Promise<void> => {
    store.push({ id: nextId++, temperature: reading.t, humidity: reading.h, received_at: reading.receivedAt });
    if (store.length > MAX_ROWS) {
      store = store.slice(store.length - MAX_ROWS);
    }
  },
  count: async (): Promise<number> => store.length,
  latest: async (limit: number): Promise<ReadingRow[]> =>
    [...store].reverse().slice(0, limit),
  stats: async (): Promise<ReadingStats> => computeStats(),
  clear: async (): Promise<void> => {
    store = [];
  },
});
