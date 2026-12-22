import {
  collection,
  doc,
  DocumentData,
  DocumentReference,
  getDocsFromServer,
  query,
  QueryConstraint,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  WriteBatch,
} from 'firebase/firestore';
import { AppState, AppStateStatus, NativeEventSubscription } from 'react-native';
import { writeTransaction } from '../db';
import { applyRemoteDose, deleteDoses, getDose, insertDoseSlots, listDosesForMedication } from '../db/doses';
import { deleteMedicationRows, getMedication, listMedications, upsertMedicationRow } from '../db/medications';
import {
  countQueue,
  getSyncState,
  listQueue,
  markQueueItemFailed,
  pendingKeys,
  queueKey,
  removeQueueItems,
  setSyncState,
  wipeLocalData,
} from '../db/syncQueue';
import { Dose, DoseStatus, Medication, normalizeForm, QueueItem } from '../db/types';
import { buildDoseSlots, planScheduleUpdate } from './doseSlots';
import { firestore } from './firebase';

const medicationsCollection = 'medications';
const dosesCollection = 'doses';
const requestTimeoutMs = 20000;
const batchLimit = 400;
const retryIntervalMs = 60000;

export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'error';

export type SyncSnapshot = {
  phase: SyncPhase;
  /** Local changes not yet uploaded. */
  pending: number;
  lastSyncedAt: string | null;
  lastError: string | null;
};

let snapshot: SyncSnapshot = { phase: 'idle', pending: 0, lastSyncedAt: null, lastError: null };
const listeners = new Set<() => void>();

function publish(patch: Partial<SyncSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((listener) => listener());
}

export function getSyncSnapshot(): SyncSnapshot {
  return snapshot;
}

export function subscribeSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

class TimeoutError extends Error {
  code = 'deadline-exceeded';
}

function withTimeout<T>(promise: Promise<T>, ms = requestTimeoutMs): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError('The request took too long.')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function errorCode(error: unknown): string {
  const code = (error as { code?: unknown })?.code;
  return typeof code === 'string' ? code : 'unknown';
}

function isOffline(error: unknown): boolean {
  const code = errorCode(error);
  return code === 'unavailable' || code === 'deadline-exceeded' || code === 'auth/network-request-failed';
}

function medicationDocument(medication: Medication, userId: string): DocumentData {
  return {
    userId,
    name: medication.name,
    dosage: medication.dosage,
    form: normalizeForm(medication.form),
    times: medication.times,
    startDate: medication.startDate,
    endDate: medication.endDate,
    notes: medication.notes,
    createdAt: medication.createdAt,
    updatedAt: serverTimestamp(),
  };
}

function doseDocument(dose: Dose, userId: string): DocumentData {
  return {
    userId,
    medicationId: dose.medicationId,
    scheduledAt: dose.scheduledAt,
    status: dose.status,
    takenAt: dose.takenAt,
    note: dose.note,
    updatedAt: serverTimestamp(),
  };
}

function isoFrom(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  return null;
}

function medicationFromDocument(id: string, data: DocumentData): Medication | null {
  if (typeof data.name !== 'string' || typeof data.startDate !== 'string' || typeof data.endDate !== 'string') {
    return null;
  }
  const createdAt = isoFrom(data.createdAt) ?? new Date().toISOString();
  return {
    id,
    name: data.name,
    dosage: String(data.dosage ?? ''),
    form: normalizeForm(data.form),
    times: Array.isArray(data.times) ? data.times.map(String) : [],
    startDate: data.startDate,
    endDate: data.endDate,
    notes: String(data.notes ?? ''),
    createdAt,
    updatedAt: isoFrom(data.updatedAt) ?? createdAt,
  };
}

const statuses: DoseStatus[] = ['pending', 'taken', 'missed'];

function doseFromDocument(id: string, data: DocumentData): Dose | null {
  if (typeof data.medicationId !== 'string' || typeof data.scheduledAt !== 'string') return null;
  const status = statuses.includes(data.status) ? (data.status as DoseStatus) : 'pending';
  return {
    id,
    medicationId: data.medicationId,
    scheduledAt: data.scheduledAt,
    status,
    takenAt: typeof data.takenAt === 'string' ? data.takenAt : null,
    note: typeof data.note === 'string' && data.note.length > 0 ? data.note : null,
    updatedAt: isoFrom(data.updatedAt),
  };
}

function sameSchedule(a: Medication, b: Medication): boolean {
  return (
    a.startDate === b.startDate && a.endDate === b.endDate && JSON.stringify(a.times) === JSON.stringify(b.times)
  );
}

function sameMedication(a: Medication, b: Medication): boolean {
  return sameSchedule(a, b) && a.name === b.name && a.dosage === b.dosage && a.form === b.form && a.notes === b.notes;
}

type PreparedWrite = { item: QueueItem; apply: ((batch: WriteBatch) => void) | null };

async function prepareWrite(item: QueueItem, userId: string): Promise<PreparedWrite> {
  if (item.entity === 'medication') {
    const medication = await getMedication(item.entityId);
    if (!medication) return { item, apply: null };
    const ref = doc(firestore, medicationsCollection, medication.id);
    return { item, apply: (batch) => batch.set(ref, medicationDocument(medication, userId)) };
  }

  const dose = await getDose(item.entityId);
  if (!dose) return { item, apply: null };
  const ref = doc(firestore, dosesCollection, dose.id);
  return { item, apply: (batch) => batch.set(ref, doseDocument(dose, userId)) };
}

async function commitBatch(writes: PreparedWrite[]) {
  const active = writes.filter((write) => write.apply);
  if (active.length === 0) return;
  const batch = writeBatch(firestore);
  active.forEach((write) => write.apply?.(batch));
  await withTimeout(batch.commit());
}

async function deleteInBatches(refs: DocumentReference[]) {
  for (let index = 0; index < refs.length; index += batchLimit) {
    const batch = writeBatch(firestore);
    refs.slice(index, index + batchLimit).forEach((ref) => batch.delete(ref));
    await withTimeout(batch.commit());
  }
}

async function deleteMedicationRemote(userId: string, medicationId: string) {
  const doses = await withTimeout(
    getDocsFromServer(
      query(
        collection(firestore, dosesCollection),
        where('userId', '==', userId),
        where('medicationId', '==', medicationId)
      )
    )
  );
  await deleteInBatches([...doses.docs.map((item) => item.ref), doc(firestore, medicationsCollection, medicationId)]);
}

async function flushQueue(userId: string): Promise<boolean> {
  const items = await listQueue();
  if (items.length === 0) return true;

  const deletes = items.filter((item) => item.entity === 'medication' && item.op === 'delete');
  const upserts = items.filter((item) => item.op === 'upsert');

  for (let index = 0; index < upserts.length; index += batchLimit) {
    const chunk = upserts.slice(index, index + batchLimit);
    const writes: PreparedWrite[] = [];
    for (const item of chunk) writes.push(await prepareWrite(item, userId));

    try {
      await commitBatch(writes);
      await removeQueueItems(chunk.map((item) => item.id));
    } catch (error) {
      if (isOffline(error)) return false;
      for (const write of writes) {
        try {
          await commitBatch([write]);
          await removeQueueItems([write.item.id]);
        } catch (single) {
          if (isOffline(single)) return false;
          await markQueueItemFailed(write.item.id, errorCode(single));
        }
      }
    }
  }

  for (const item of deletes) {
    try {
      await deleteMedicationRemote(userId, item.entityId);
      await removeQueueItems([item.id]);
    } catch (error) {
      if (isOffline(error)) return false;
      await markQueueItemFailed(item.id, errorCode(error));
    }
  }

  return true;
}

const doseCursorKey = 'doseCursor';
const lastSyncKey = 'lastSyncAt';
const ownerKey = 'owner';

async function fetchRemoteDoses(userId: string, cursor: number) {
  const constraints: QueryConstraint[] = [where('userId', '==', userId)];
  try {
    return await withTimeout(
      getDocsFromServer(
        query(
          collection(firestore, dosesCollection),
          ...constraints,
          ...(cursor > 0 ? [where('updatedAt', '>=', Timestamp.fromMillis(cursor))] : [])
        )
      )
    );
  } catch (error) {
    if (cursor === 0 || errorCode(error) !== 'failed-precondition') throw error;
    return withTimeout(getDocsFromServer(query(collection(firestore, dosesCollection), ...constraints)));
  }
}

async function pullRemote(userId: string): Promise<{ changed: boolean; problem: string | null }> {
  const cursor = Number((await getSyncState(doseCursorKey)) ?? 0);
  let problem: string | null = null;
  let doseSnapshot: Awaited<ReturnType<typeof fetchRemoteDoses>> | null = null;
  try {
    doseSnapshot = await fetchRemoteDoses(userId, cursor);
  } catch (error) {
    if (errorCode(error) !== 'permission-denied') throw error;
    problem = 'permission-denied';
  }

  const medicationSnapshot = await withTimeout(
    getDocsFromServer(query(collection(firestore, medicationsCollection), where('userId', '==', userId)))
  );
  const remote = medicationSnapshot.docs
    .map((item) => medicationFromDocument(item.id, item.data()))
    .filter((item): item is Medication => item !== null);

  let changed = false;
  const now = new Date();

  await writeTransaction(async (db) => {
    if ((await getSyncState(ownerKey, db)) !== userId) return;

    const pending = await pendingKeys(db);
    const local = new Map((await listMedications(db)).map((item) => [item.id, item]));
    const remoteIds = new Set<string>();

    for (const medication of remote) {
      remoteIds.add(medication.id);
      if (pending.has(queueKey('medication', medication.id))) continue;

      const existing = local.get(medication.id);
      if (!existing) {
        await upsertMedicationRow(db, medication);
        await insertDoseSlots(db, buildDoseSlots(medication));
        changed = true;
      } else if (!sameMedication(existing, medication)) {
        await upsertMedicationRow(db, medication);
        if (!sameSchedule(existing, medication)) {
          const plan = planScheduleUpdate(
            await listDosesForMedication(db, medication.id),
            buildDoseSlots(medication),
            now
          );
          await deleteDoses(db, plan.remove);
          await insertDoseSlots(db, plan.insert);
        }
        changed = true;
      }
    }

    for (const medication of local.values()) {
      if (remoteIds.has(medication.id) || pending.has(queueKey('medication', medication.id))) continue;
      await deleteMedicationRows(db, medication.id);
      changed = true;
    }

    if (doseSnapshot) {
      let newestUpdate = cursor;
      for (const item of doseSnapshot.docs) {
        const data = item.data();
        if (data.updatedAt instanceof Timestamp) newestUpdate = Math.max(newestUpdate, data.updatedAt.toMillis());
        if (pending.has(queueKey('dose', item.id))) continue;
        const dose = doseFromDocument(item.id, data);
        if (dose && (await applyRemoteDose(db, dose))) changed = true;
      }
      await setSyncState(db, doseCursorKey, String(newestUpdate));
    }

    await setSyncState(db, lastSyncKey, new Date().toISOString());
  });

  return { changed, problem };
}

let activeUser: string | null = null;
let running: Promise<void> | null = null;
let runAgain = false;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setInterval> | null = null;
let appStateSubscription: NativeEventSubscription | null = null;
let remoteChangeHandler: (() => void) | null = null;

async function runOnce(userId: string) {
  const report = (patch: Partial<SyncSnapshot>) => {
    if (activeUser === userId) publish(patch);
  };

  report({ phase: 'syncing', pending: await countQueue() });

  try {
    const online = await flushQueue(userId);
    if (!online) {
      report({ phase: 'offline', pending: await countQueue() });
      return;
    }

    const { changed, problem } = await pullRemote(userId);
    if (changed && activeUser === userId) remoteChangeHandler?.();

    const pending = await countQueue();
    const failed =
      (pending > 0 ? (await listQueue()).find((item) => item.lastError)?.lastError : null) ?? problem ?? null;
    report({
      phase: failed ? 'error' : 'idle',
      pending,
      lastSyncedAt: (await getSyncState(lastSyncKey)) ?? snapshot.lastSyncedAt,
      lastError: failed,
    });
  } catch (error) {
    report({
      phase: isOffline(error) ? 'offline' : 'error',
      pending: await countQueue(),
      lastError: isOffline(error) ? null : errorCode(error),
    });
  }
}

export function syncNow(): Promise<void> {
  const userId = activeUser;
  if (!userId) return Promise.resolve();

  if (running) {
    runAgain = true;
    return running;
  }

  running = (async () => {
    do {
      runAgain = false;
      if (activeUser !== userId) return;
      await runOnce(userId);
    } while (runAgain);
  })().finally(() => {
    running = null;
  });

  return running;
}

export function requestSync() {
  if (!activeUser) return;
  countQueue()
    .then((pending) => publish({ pending }))
    .catch(() => undefined);
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    void syncNow();
  }, 800);
}

export async function prepareLocalDataFor(userId: string) {
  const owner = await getSyncState(ownerKey);
  if (owner && owner !== userId) await wipeLocalData();
  await writeTransaction((db) => setSyncState(db, ownerKey, userId));
  publish({
    pending: await countQueue(),
    lastSyncedAt: await getSyncState(lastSyncKey),
    lastError: null,
    phase: 'idle',
  });
}

export function startSync(userId: string, onRemoteChange: () => void) {
  activeUser = userId;
  remoteChangeHandler = onRemoteChange;

  appStateSubscription?.remove();
  appStateSubscription = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state === 'active') void syncNow();
  });

  if (retryTimer) clearInterval(retryTimer);
  retryTimer = setInterval(() => {
    if (AppState.currentState === 'active' && snapshot.pending > 0 && !running) void syncNow();
  }, retryIntervalMs);

  void syncNow();
}

export function pauseSync(): () => void {
  const userId = activeUser;
  const handler = remoteChangeHandler;
  stopSync();
  return () => {
    if (userId && handler) startSync(userId, handler);
  };
}

export async function waitForSyncToFinish() {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  await (running ?? Promise.resolve());
}

export function stopSync() {
  activeUser = null;
  remoteChangeHandler = null;
  appStateSubscription?.remove();
  appStateSubscription = null;
  if (retryTimer) clearInterval(retryTimer);
  retryTimer = null;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = null;
  publish({ phase: 'idle', pending: 0, lastSyncedAt: null, lastError: null });
}

export async function deleteAllRemoteData(userId: string) {
  const [medications, doses] = await Promise.all([
    withTimeout(getDocsFromServer(query(collection(firestore, medicationsCollection), where('userId', '==', userId)))),
    withTimeout(getDocsFromServer(query(collection(firestore, dosesCollection), where('userId', '==', userId)))),
  ]);
  await deleteInBatches([...doses.docs.map((item) => item.ref), ...medications.docs.map((item) => item.ref)]);
}

export function describeSyncError(code: string | null): string {
  if (code === 'permission-denied') {
    return 'Le cloud a refusé certaines modifications. Vérifiez le déploiement des règles Firestore.';
  }
  if (code === 'unauthenticated') return 'Reconnectez-vous pour sauvegarder vos modifications.';
  return 'Certaines modifications n’ont pas encore pu être envoyées. Elles sont conservées sur ce téléphone.';
}
