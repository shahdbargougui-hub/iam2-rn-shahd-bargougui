import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FirebaseError } from 'firebase/app';
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { bookRepo, type Book, type BookStatus, type NewBook } from '@/db/bookRepo';
import { useAuth } from '@/features/auth/AuthContext';
import { startBooksSync } from '@/features/sync/booksSync';
import { firebase } from '@/lib/firebase';

// Les écrans et composants prennent ces types ici, jamais dans @/db.
export type { Book, BookStatus };

export type SyncState = 'local' | 'syncing' | 'synced' | 'error';

type BooksContextValue = {
  books: Book[];
  loading: boolean;
  syncState: SyncState;
  syncError: string | null;
  add: (book: NewBook) => Promise<void>;
  setStatus: (id: number, status: BookStatus) => Promise<void>;
  remove: (id: number) => Promise<void>;
  retrySync: () => void;
};

const BooksContext = createContext<BooksContextValue | null>(null);

function syncErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError && error.code === 'permission-denied') {
    return 'Synchronisation refusée par les règles Firestore.';
  }
  return 'Synchronisation impossible. Vos livres restent enregistrés sur ce téléphone.';
}

export function BooksProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const { user, initializing } = useAuth();
  const uid = user?.uid ?? null;
  const syncRef = useRef<ReturnType<typeof startBooksSync> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState<{ state: SyncState; error: string | null }>({
    state: 'syncing',
    error: null,
  });

  const { data: books = [], isPending } = useQuery({
    queryKey: ['books', uid],
    queryFn: () => bookRepo(db).all(uid),
    enabled: !initializing,
    networkMode: 'always', // lecture SQLite : fonctionne hors ligne
  });

  useEffect(() => {
    if (!firebase || !uid) return;
    const sync = startBooksSync({
      firestore: firebase.firestore,
      repo: bookRepo(db),
      uid,
      onLocalChange: () => queryClient.invalidateQueries({ queryKey: ['books'] }),
      onSynced: () => setProgress({ state: 'synced', error: null }),
      onError: (error) => setProgress({ state: 'error', error: syncErrorMessage(error) }),
    });
    syncRef.current = sync;
    return () => {
      sync.stop();
      syncRef.current = null;
      setProgress({ state: 'syncing', error: null });
    };
  }, [db, queryClient, uid, attempt]);

  async function afterChange() {
    await queryClient.invalidateQueries({ queryKey: ['books'] });
    if (syncRef.current) {
      setProgress({ state: 'syncing', error: null });
      void syncRef.current.push();
    }
  }

  const value: BooksContextValue = {
    books,
    loading: isPending,
    syncState: uid ? progress.state : 'local',
    syncError: uid ? progress.error : null,
    add: async (book) => {
      await bookRepo(db).add(book, uid);
      await afterChange();
    },
    setStatus: async (id, status) => {
      await bookRepo(db).setStatus(id, status);
      await afterChange();
    },
    remove: async (id) => {
      await bookRepo(db).remove(id);
      await afterChange();
    },
    retrySync: () => setAttempt((n) => n + 1),
  };

  return <BooksContext.Provider value={value}>{children}</BooksContext.Provider>;
}

export function useBooks(): BooksContextValue {
  const value = useContext(BooksContext);
  if (value === null) {
    throw new Error('useBooks must be used inside <BooksProvider>');
  }
  return value;
}
