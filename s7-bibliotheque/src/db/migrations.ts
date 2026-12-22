import type { SQLiteDatabase } from 'expo-sqlite';

const DATABASE_VERSION = 2;

export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;
  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = 'wal';
      CREATE TABLE IF NOT EXISTS books (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
    `);
    version = 1;
  }
  if (version === 1) {
    // Colonnes nécessaires à la synchronisation Firestore.
    await db.withTransactionAsync(async () => {
      await db.execAsync(`
        ALTER TABLE books ADD COLUMN remote_id TEXT;
        ALTER TABLE books ADD COLUMN owner_id TEXT;
        ALTER TABLE books ADD COLUMN dirty INTEGER NOT NULL DEFAULT 1;
        ALTER TABLE books ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE books ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
        UPDATE books SET remote_id = lower(hex(randomblob(16)));
        CREATE UNIQUE INDEX books_remote_id ON books (remote_id);
        PRAGMA user_version = 2;
      `);
    });
    version = 2;
  }
}
