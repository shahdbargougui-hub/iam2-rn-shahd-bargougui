// Runs against the Firestore emulator: npm run test:rules
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { deleteApp, FirebaseApp, initializeApp } from 'firebase/app';
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  Firestore,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  terminate,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';

const projectId = 'demo-medika';
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
const apps: FirebaseApp[] = [];
const databases: Firestore[] = [];

function connect(userId: string): Firestore {
  const app = initializeApp({ projectId, apiKey: 'demo' }, `${userId}-${Math.random()}`);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, Number(port), { mockUserToken: { user_id: userId } });
  apps.push(app);
  databases.push(db);
  return db;
}

const alice = connect('alice');
const bob = connect('bob');

const medication = {
  userId: 'alice',
  name: 'Metformin',
  dosage: '500 mg',
  times: ['08:00', '20:00'],
  startDate: '2026-12-01',
  endDate: '2026-12-30',
  notes: 'Take with meals.',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: serverTimestamp(),
};

function dose(overrides: Record<string, unknown> = {}) {
  return {
    userId: 'alice',
    medicationId: 'med-a',
    scheduledAt: '2026-12-20T07:00:00.000Z',
    status: 'taken',
    takenAt: '2026-12-20T07:04:00.000Z',
    note: null,
    updatedAt: serverTimestamp(),
    ...overrides,
  };
}

async function denied(promise: Promise<unknown>) {
  await assert.rejects(promise, (error: { code?: string }) => error.code === 'permission-denied');
}

after(async () => {
  await Promise.all(databases.map((db) => terminate(db)));
  await Promise.all(apps.map((app) => deleteApp(app)));
});

describe('medications', () => {
  it('lets the owner write and read', async () => {
    await setDoc(doc(alice, 'medications', 'med-a'), medication);
    const snapshot = await getDoc(doc(alice, 'medications', 'med-a'));
    assert.equal(snapshot.data()?.name, 'Metformin');
  });

  it('hides them from other users', async () => {
    await denied(getDoc(doc(bob, 'medications', 'med-a')));
    await denied(getDocs(query(collection(bob, 'medications'), where('userId', '==', 'alice'))));
    await denied(setDoc(doc(bob, 'medications', 'med-a'), { ...medication, userId: 'bob' }));
    await denied(deleteDoc(doc(bob, 'medications', 'med-a')));
  });

  it('rejects invalid data', async () => {
    await denied(setDoc(doc(alice, 'medications', 'bad-1'), { ...medication, name: '' }));
    await denied(setDoc(doc(alice, 'medications', 'bad-2'), { ...medication, times: [] }));
    await denied(setDoc(doc(alice, 'medications', 'bad-3'), { ...medication, notes: 'x'.repeat(1001) }));
    await denied(setDoc(doc(alice, 'medications', 'bad-4'), { ...medication, userId: 'bob' }));
  });

  it('accepts documents written by the previous app version', async () => {
    const { updatedAt: _ignored, ...legacy } = medication;
    await setDoc(doc(alice, 'medications', 'legacy'), { ...legacy, createdAt: serverTimestamp() });
  });

  it('allows deleting a document that was never uploaded', async () => {
    await deleteDoc(doc(alice, 'medications', 'never-uploaded'));
  });
});

describe('doses', () => {
  it('lets the owner back up a dose and read it back incrementally', async () => {
    const before = Timestamp.fromMillis(Date.now() - 60_000);
    await setDoc(doc(alice, 'doses', 'med-a_2026-12-20T07:00:00.000Z'), dose());
    const snapshot = await getDocs(
      query(collection(alice, 'doses'), where('userId', '==', 'alice'), where('updatedAt', '>=', before))
    );
    assert.equal(snapshot.size, 1);
    assert.equal(snapshot.docs[0].data().status, 'taken');
  });

  it('supports the query used to delete a medication', async () => {
    const snapshot = await getDocs(
      query(collection(alice, 'doses'), where('userId', '==', 'alice'), where('medicationId', '==', 'med-a'))
    );
    assert.equal(snapshot.size, 1);
  });

  it('hides doses from other users', async () => {
    await denied(getDocs(query(collection(bob, 'doses'), where('userId', '==', 'alice'))));
    await denied(setDoc(doc(bob, 'doses', 'med-a_2026-12-20T07:00:00.000Z'), dose({ userId: 'bob' })));
  });

  it('requires a server timestamp, so incremental sync never misses a change', async () => {
    await denied(setDoc(doc(alice, 'doses', 'bad-time'), dose({ updatedAt: Timestamp.fromMillis(0) })));
    const { updatedAt: _ignored, ...withoutTime } = dose();
    await denied(setDoc(doc(alice, 'doses', 'no-time'), withoutTime));
  });

  it('rejects invalid doses', async () => {
    await denied(setDoc(doc(alice, 'doses', 'bad-status'), dose({ status: 'skipped' })));
    await denied(setDoc(doc(alice, 'doses', 'long-note'), dose({ note: 'x'.repeat(501) })));
  });

  it('accepts notes and an undone dose', async () => {
    await setDoc(doc(alice, 'doses', 'noted'), dose({ status: 'pending', takenAt: null, note: 'Felt dizzy' }));
  });

  it('commits a mixed batch like the app does', async () => {
    const batch = writeBatch(alice);
    batch.set(doc(alice, 'medications', 'med-b'), { ...medication, name: 'Lisinopril' });
    batch.set(doc(alice, 'doses', 'med-b_2026-12-20T08:00:00.000Z'), dose({ medicationId: 'med-b' }));
    batch.delete(doc(alice, 'doses', 'does-not-exist'));
    await batch.commit();
  });
});
