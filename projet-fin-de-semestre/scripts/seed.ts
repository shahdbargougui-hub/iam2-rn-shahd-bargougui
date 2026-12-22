import 'dotenv/config';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { addDays, toDateKey } from '../services/dates';
import { sampleMedications } from '../services/sampleMedications';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing in .env`);
  return value;
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function getOrCreateUser(email: string, password: string) {
  const auth = getAuth();
  try {
    return await auth.getUserByEmail(email);
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/user-not-found') throw error;
    return auth.createUser({ email, password, emailVerified: true });
  }
}

async function main() {
  const keyPath = path.resolve(process.cwd(), requireEnv('FIREBASE_SERVICE_ACCOUNT_PATH'));
  const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));

  if (getApps().length === 0) {
    initializeApp({ credential: cert(serviceAccount) });
  }

  const user = await getOrCreateUser(requireEnv('SEED_USER_EMAIL'), requireEnv('SEED_USER_PASSWORD'));
  const firestore = getFirestore();
  const batch = firestore.batch();

  const startDate = new Date();
  const endDate = addDays(startDate, 29);

  for (const sample of sampleMedications) {
    const ref = firestore.collection('medications').doc(`${user.uid}-${slugify(sample.name)}`);
    batch.set(ref, {
      userId: user.uid,
      name: sample.name,
      dosage: sample.dosage,
      form: sample.form,
      times: sample.times,
      startDate: toDateKey(startDate),
      endDate: toDateKey(endDate),
      notes: sample.notes,
      createdAt: new Date().toISOString(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  await batch.commit();
  console.log(`seeded ${sampleMedications.length} medications for the test user`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
