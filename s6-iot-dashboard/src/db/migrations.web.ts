/**
 * Web shim for DB migrations – no-op on web since we use in-memory storage.
 */
export async function migrateDbIfNeeded(_db: unknown): Promise<void> {
  // No SQLite on web – nothing to migrate.
}
