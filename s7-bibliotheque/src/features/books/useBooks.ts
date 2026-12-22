import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { bookRepo, type Book, type NewBook } from '@/db/bookRepo';

export function useBooks() {
  const db = useSQLiteContext();
  const [books, setBooks] = useState<Book[]>([]);

  useEffect(() => {
    let active = true;
    bookRepo(db)
      .all()
      .then((rows) => {
        if (active) setBooks(rows);
      });
    return () => {
      active = false;
    };
  }, [db]);

  async function add(book: NewBook) {
    const repo = bookRepo(db);
    await repo.add(book);
    setBooks(await repo.all());
  }

  async function remove(id: number) {
    const repo = bookRepo(db);
    await repo.remove(id);
    setBooks(await repo.all());
  }

  return { books, add, remove };
}
