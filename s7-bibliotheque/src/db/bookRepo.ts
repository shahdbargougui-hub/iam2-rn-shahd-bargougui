import type { SQLiteDatabase } from 'expo-sqlite';

export type BookStatus = 'todo' | 'reading' | 'done';
export type Book = {
  id: number;
  title: string;
  author: string;
  status: BookStatus;
  created_at: number;
  /** Identifiant du document Firestore, généré localement dès l'ajout. */
  remote_id: string;
  /** uid Firebase, ou null pour un livre ajouté sans compte. */
  owner_id: string | null;
  /** 1 si une modification locale n'a pas encore été envoyée. */
  dirty: number;
  /** 1 si le livre est supprimé localement mais pas encore dans Firestore. */
  deleted: number;
  /** Augmente à chaque modification locale. */
  revision: number;
};
export type NewBook = Pick<Book, 'title' | 'author' | 'status'>;
export type RemoteBook = NewBook & Pick<Book, 'remote_id' | 'created_at'>;

export const bookRepo = (db: SQLiteDatabase) => ({
  // `IS` compare aussi correctement les valeurs NULL.
  all: (ownerId: string | null) =>
    db.getAllAsync<Book>(
      'SELECT * FROM books WHERE owner_id IS ? AND deleted = 0 ORDER BY created_at DESC',
      ownerId,
    ),
  add: (b: NewBook, ownerId: string | null) =>
    db.runAsync(
      `INSERT INTO books (title, author, status, created_at, remote_id, owner_id)
       VALUES (?, ?, ?, ?, lower(hex(randomblob(16))), ?)`,
      b.title,
      b.author,
      b.status,
      Date.now(),
      ownerId,
    ),
  setStatus: (id: number, status: BookStatus) =>
    db.runAsync(
      'UPDATE books SET status = ?, dirty = 1, revision = revision + 1 WHERE id = ?',
      status,
      id,
    ),
  /** Un livre sans compte disparaît tout de suite ; sinon il attend la suppression distante. */
  remove: async (id: number) => {
    await db.runAsync('DELETE FROM books WHERE id = ? AND owner_id IS NULL', id);
    await db.runAsync(
      'UPDATE books SET deleted = 1, dirty = 1, revision = revision + 1 WHERE id = ?',
      id,
    );
  },

  // --- Synchronisation ---
  claimUnowned: (ownerId: string) =>
    db.runAsync('UPDATE books SET owner_id = ?, dirty = 1 WHERE owner_id IS NULL', ownerId),
  pending: (ownerId: string) =>
    db.getAllAsync<Book>('SELECT * FROM books WHERE owner_id = ? AND dirty = 1', ownerId),
  /** Sans effet si le livre a encore été modifié pendant l'envoi. */
  markPushed: async (book: Book) => {
    if (book.deleted) {
      await db.runAsync('DELETE FROM books WHERE id = ?', book.id);
    } else {
      await db.runAsync(
        'UPDATE books SET dirty = 0 WHERE id = ? AND revision = ?',
        book.id,
        book.revision,
      );
    }
  },
  /** Aligne les livres locaux sur Firestore, sans toucher aux modifications en attente. */
  applyRemote: async (remote: RemoteBook[], ownerId: string) => {
    for (const b of remote) {
      await db.runAsync(
        `INSERT INTO books (title, author, status, created_at, remote_id, owner_id, dirty)
         VALUES (?, ?, ?, ?, ?, ?, 0)
         ON CONFLICT (remote_id) DO UPDATE SET
           title = excluded.title, author = excluded.author,
           status = excluded.status, created_at = excluded.created_at
         WHERE books.dirty = 0`,
        b.title,
        b.author,
        b.status,
        b.created_at,
        b.remote_id,
        ownerId,
      );
    }
    await db.runAsync(
      `DELETE FROM books WHERE owner_id = ? AND dirty = 0
       AND remote_id NOT IN (SELECT value FROM json_each(?))`,
      ownerId,
      JSON.stringify(remote.map((b) => b.remote_id)),
    );
  },
});
