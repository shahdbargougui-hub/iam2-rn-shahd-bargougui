import type { SQLiteDatabase } from 'expo-sqlite';

export type BookStatus = 'todo' | 'reading' | 'done';
export type Book = { id: number; title: string; author: string; status: BookStatus; created_at: number };
export type NewBook = Pick<Book, 'title' | 'author' | 'status'>;

export const bookRepo = (db: SQLiteDatabase) => ({
  all: () => db.getAllAsync<Book>('SELECT * FROM books ORDER BY created_at DESC'),
  add: (b: NewBook) =>
    db.runAsync(
      'INSERT INTO books (title, author, status, created_at) VALUES (?, ?, ?, ?)',
      b.title,
      b.author,
      b.status,
      Date.now(),
    ),
  remove: (id: number) => db.runAsync('DELETE FROM books WHERE id = ?', id),
});
