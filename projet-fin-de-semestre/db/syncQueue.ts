import { Database, getDatabase, writeTransaction } from './index';
import { QueueItem, SyncEntity, SyncOp } from './types';

export function queueKey(entity: SyncEntity, entityId: string) {
  return `${entity}:${entityId}`;
}

/**
 * Records that an entity changed locally and must be uploaded. Only the latest
 * operation per entity is kept. REPLACE gives the row a new id, so an upload
 * that is already in flight for the older version cannot remove the newer one.
 */
export async function enqueue(db: Database, entity: SyncEntity, entityId: string, op: SyncOp) {
  await db.runAsync(
    'INSERT OR REPLACE INTO sync_queue (entity, entityId, op, queuedAt, attempts) VALUES (?, ?, ?, ?, 0)',
    [entity, entityId, op, new Date().toISOString()]
  );
}

export async function listQueue(): Promise<QueueItem[]> {
  const db = await getDatabase();
  return db.getAllAsync<QueueItem>(
    'SELECT id, entity, entityId, op, queuedAt, attempts, lastError FROM sync_queue ORDER BY id'
  );
}

export async function countQueue(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM sync_queue');
  return row?.count ?? 0;
}

export async function pendingKeys(db: Database): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ entity: SyncEntity; entityId: string }>(
    'SELECT entity, entityId FROM sync_queue'
  );
  return new Set(rows.map((row) => queueKey(row.entity, row.entityId)));
}

export async function removeQueueItems(ids: number[]) {
  if (ids.length === 0) return;
  await writeTransaction(async (db) => {
    for (const id of ids) {
      await db.runAsync('DELETE FROM sync_queue WHERE id = ?', [id]);
    }
  });
}

export async function markQueueItemFailed(id: number, error: string) {
  await writeTransaction(async (db) => {
    await db.runAsync('UPDATE sync_queue SET attempts = attempts + 1, lastError = ? WHERE id = ?', [error, id]);
  });
}

export async function getSyncState(key: string, db?: Database): Promise<string | null> {
  const database = db ?? (await getDatabase());
  const row = await database.getFirstAsync<{ value: string }>('SELECT value FROM sync_state WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSyncState(db: Database, key: string, value: string) {
  await db.runAsync(
    'INSERT INTO sync_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value]
  );
}

/** Removes every local row: medications, doses, the outbox and sync bookkeeping. */
export async function wipeLocalData() {
  await writeTransaction(async (db) => {
    await db.runAsync('DELETE FROM doses');
    await db.runAsync('DELETE FROM medications');
    await db.runAsync('DELETE FROM sync_queue');
    await db.runAsync('DELETE FROM sync_state');
  });
}
