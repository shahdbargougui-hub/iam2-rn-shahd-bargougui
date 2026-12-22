import * as SQLite from 'expo-sqlite';
import { migrations } from './migrations';

export type Database = SQLite.SQLiteDatabase;

const databaseName = 'medika.db';

let databasePromise: Promise<Database> | null = null;

async function migrate(database: Database) {
  const row = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  for (const migration of migrations) {
    if (migration.version <= current) continue;

    await database.withTransactionAsync(async () => {
      await database.execAsync(migration.up);
      await database.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }
}

export function getDatabase(): Promise<Database> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(databaseName)
      .then(async (database) => {
        await database.execAsync('PRAGMA foreign_keys = ON;');
        await migrate(database);
        return database;
      })
      .catch((error) => {
        databasePromise = null;
        throw error;
      });
  }
  return databasePromise;
}

let writeChain: Promise<unknown> = Promise.resolve();

/**
 * Runs `task` inside a transaction. Writes are queued one after another so a
 * user action and a background sync can never interleave inside the same
 * transaction.
 */
export function writeTransaction<T>(task: (db: Database) => Promise<T>): Promise<T> {
  const run = writeChain.then(async () => {
    const db = await getDatabase();
    let result: T | undefined;
    await db.withTransactionAsync(async () => {
      result = await task(db);
    });
    return result as T;
  });
  writeChain = run.catch(() => undefined);
  return run;
}
