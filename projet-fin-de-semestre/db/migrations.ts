export type Migration = {
  version: number;
  up: string;
};

export const migrations: Migration[] = [
  {
    version: 1,
    up: `
      CREATE TABLE IF NOT EXISTS medications (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        dosage TEXT NOT NULL,
        times TEXT NOT NULL,
        startDate TEXT NOT NULL,
        endDate TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        createdAt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS doses (
        id TEXT PRIMARY KEY NOT NULL,
        medicationId TEXT NOT NULL REFERENCES medications(id) ON DELETE CASCADE,
        scheduledAt TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        takenAt TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_doses_scheduled ON doses (scheduledAt);
    `,
  },
  {
    version: 2,
    up: `ALTER TABLE doses ADD COLUMN note TEXT;`,
  },
  {
    // Cloud backup for everything: a local outbox of changes waiting to upload,
    // and timestamps used to reconcile with Firestore.
    version: 3,
    up: `
      ALTER TABLE medications ADD COLUMN updatedAt TEXT;
      ALTER TABLE doses ADD COLUMN updatedAt TEXT;
      CREATE INDEX IF NOT EXISTS idx_doses_medication ON doses (medicationId);

      CREATE TABLE IF NOT EXISTS sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity TEXT NOT NULL,
        entityId TEXT NOT NULL,
        op TEXT NOT NULL,
        queuedAt TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        lastError TEXT,
        UNIQUE (entity, entityId)
      );

      CREATE TABLE IF NOT EXISTS sync_state (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      UPDATE medications SET updatedAt = createdAt WHERE updatedAt IS NULL;

      -- Upload everything that so far only existed on this device.
      INSERT OR IGNORE INTO sync_queue (entity, entityId, op, queuedAt)
        SELECT 'medication', id, 'upsert', strftime('%Y-%m-%dT%H:%M:%fZ', 'now') FROM medications;
      INSERT OR IGNORE INTO sync_queue (entity, entityId, op, queuedAt)
        SELECT 'dose', id, 'upsert', strftime('%Y-%m-%dT%H:%M:%fZ', 'now') FROM doses
        WHERE status = 'taken' OR note IS NOT NULL;
    `,
  },
  {
    // Medication galenic form (capsule, tablet, bottle, pillbox) for 3D UI icons.
    version: 4,
    up: `ALTER TABLE medications ADD COLUMN form TEXT NOT NULL DEFAULT 'capsule';`,
  },
];
