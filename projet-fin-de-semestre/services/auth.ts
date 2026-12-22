import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import { countQueue, wipeLocalData } from '../db/syncQueue';
import { auth } from './firebase';
import { cancelAllReminders } from './notifications';
import { deleteAllRemoteData, pauseSync, stopSync, syncNow, waitForSyncToFinish } from './sync';

export function watchAuth(listener: (user: User | null) => void) {
  return onAuthStateChanged(auth, listener);
}

export function logIn(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export function register(email: string, password: string) {
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export function resetPassword(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

async function clearDevice() {
  stopSync();
  await waitForSyncToFinish();
  await cancelAllReminders().catch(() => undefined);
  await wipeLocalData();
}

export type LogOutResult = { done: true } | { done: false; unsaved: number };

export async function logOut(options: { force?: boolean } = {}): Promise<LogOutResult> {
  if (!options.force) {
    await syncNow();
    const unsaved = await countQueue();
    if (unsaved > 0) return { done: false, unsaved };
  }

  await clearDevice();
  await signOut(auth);
  return { done: true };
}

export async function deleteAccount(password: string) {
  const user = auth.currentUser;
  if (!user?.email) throw Object.assign(new Error('Non connecté.'), { code: 'auth/no-current-user' });

  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));

  const resumeSync = pauseSync();
  try {
    await waitForSyncToFinish();
    await deleteAllRemoteData(user.uid);
    await deleteUser(user);
  } catch (error) {
    resumeSync();
    throw error;
  }
  await clearDevice();
}

const messages: Record<string, string> = {
  'auth/invalid-email': 'Cette adresse email n’est pas valide.',
  'auth/missing-email': 'Entrez votre adresse email.',
  'auth/missing-password': 'Entrez votre mot de passe.',
  'auth/weak-password': 'Utilisez au moins 6 caractères pour le mot de passe.',
  'auth/email-already-in-use': 'Un compte existe déjà pour cette adresse email. Connectez-vous.',
  'auth/invalid-credential': 'Email ou mot de passe incorrect.',
  'auth/wrong-password': 'Le mot de passe est incorrect.',
  'auth/user-not-found': 'Aucun compte n’utilise cette adresse email.',
  'auth/too-many-requests': 'Trop de tentatives. Attendez quelques minutes puis réessayez.',
  'auth/network-request-failed': 'Pas de connexion internet. Vérifiez votre réseau et réessayez.',
  'auth/requires-recent-login': 'Pour votre sécurité, reconnectez-vous puis réessayez.',
  unavailable: 'Pas de connexion internet. Vérifiez votre réseau et réessayez.',
  'deadline-exceeded': 'La requête a expiré. Vérifiez votre connexion internet.',
};

export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  return messages[code] ?? 'Une erreur est survenue. Réessayez dans un instant.';
}
