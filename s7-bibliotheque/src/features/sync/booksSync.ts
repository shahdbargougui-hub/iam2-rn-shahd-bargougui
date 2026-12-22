import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore';
import type { Book, bookRepo, BookStatus, RemoteBook } from '@/db/bookRepo';

type Repo = ReturnType<typeof bookRepo>;
type Options = {
  firestore: Firestore;
  repo: Repo;
  uid: string;
  onLocalChange: () => void;
  onSynced: () => void;
  onError: (error: unknown) => void;
};

const STATUSES: BookStatus[] = ['todo', 'reading', 'done'];

function toRemoteBook(id: string, data: DocumentData): RemoteBook {
  return {
    remote_id: id,
    title: String(data.title ?? ''),
    author: String(data.author ?? ''),
    status: STATUSES.includes(data.status) ? data.status : 'todo',
    created_at: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now(),
  };
}

/** Synchronise SQLite et Firestore pour un utilisateur, jusqu'à l'appel de stop(). */
export function startBooksSync({
  firestore,
  repo,
  uid,
  onLocalChange,
  onSynced,
  onError,
}: Options) {
  const books = collection(firestore, 'books');
  let stopped = false;
  let pushing = false;
  let pushAgain = false;
  let applying = Promise.resolve();

  async function pushOne(book: Book) {
    const ref = doc(books, book.remote_id);
    if (book.deleted) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        title: book.title,
        author: book.author,
        status: book.status,
        ownerId: uid,
        createdAt: Timestamp.fromMillis(book.created_at),
        updatedAt: serverTimestamp(),
      });
    }
    await repo.markPushed(book);
  }

  // Hors ligne, les écritures Firestore attendent le retour du réseau. Si l'application est
  // fermée entre-temps, `dirty` reste à 1 dans SQLite et l'envoi reprend au démarrage suivant.
  async function push() {
    if (stopped) return;
    if (pushing) {
      pushAgain = true;
      return;
    }
    pushing = true;
    try {
      do {
        pushAgain = false;
        const pending = await repo.pending(uid);
        await Promise.all(pending.map(pushOne));
      } while (pushAgain && !stopped);
      if (!stopped) onSynced();
    } catch (error) {
      if (!stopped) onError(error);
    } finally {
      pushing = false;
    }
  }

  const unsubscribe = onSnapshot(
    query(books, where('ownerId', '==', uid)),
    { includeMetadataChanges: true },
    (snapshot) => {
      // Seul un état confirmé par le serveur peut remplacer ou supprimer des livres locaux.
      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
      const remote = snapshot.docs.map((d) => toRemoteBook(d.id, d.data()));
      applying = applying
        .then(async () => {
          if (stopped) return;
          await repo.applyRemote(remote, uid);
          onLocalChange();
        })
        .catch(onError);
    },
    (error) => {
      if (!stopped) onError(error);
    },
  );

  repo
    .claimUnowned(uid)
    .then(() => {
      onLocalChange();
      return push();
    })
    .catch(onError);

  return {
    push,
    stop: () => {
      stopped = true;
      unsubscribe();
    },
  };
}
