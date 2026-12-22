import type { SQLiteDatabase } from 'expo-sqlite';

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

// One reading every 5 seconds is 720 rows per hour: keep only the most recent ones.
const MAX_ROWS = 500;

export const readingRepo = (db: SQLiteDatabase) => ({
  add: (reading: NewReading) =>
    db.withTransactionAsync(async () => {
      await db.runAsync(
        'INSERT INTO readings (temperature, humidity, received_at) VALUES (?, ?, ?)',
        reading.t,
        reading.h,
        reading.receivedAt,
      );
      await db.runAsync(
        'DELETE FROM readings WHERE id NOT IN (SELECT id FROM readings ORDER BY id DESC LIMIT ?)',
        MAX_ROWS,
      );
    }),
  count: async () => (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM readings'))?.n ?? 0,
  latest: (limit: number) =>
    db.getAllAsync<ReadingRow>('SELECT * FROM readings ORDER BY id DESC LIMIT ?', limit),
  stats: async (): Promise<ReadingStats> =>
    (await db.getFirstAsync<ReadingStats>(
      'SELECT COUNT(*) AS n, MIN(temperature) AS min, MAX(temperature) AS max, AVG(temperature) AS avg FROM readings',
    )) ?? { n: 0, min: null, max: null, avg: null },
  clear: () => db.runAsync('DELETE FROM readings'),
});
