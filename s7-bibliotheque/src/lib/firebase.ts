import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, type Auth } from 'firebase/auth';
// @ts-expect-error TS2305: the React Native build of firebase/auth exports getReactNativePersistence, but its default type declarations do not list it.
import { getReactNativePersistence } from 'firebase/auth';
import { getFirestore, initializeFirestore, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const databaseId = process.env.EXPO_PUBLIC_FIREBASE_DATABASE_ID || '(default)';

function connect(): { auth: Auth; firestore: Firestore } | null {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId || !firebaseConfig.appId) return null;

  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

  let auth: Auth;
  try {
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Web build, or already initialized by a fast refresh.
    auth = getAuth(app);
  }

  let firestore: Firestore;
  try {
    firestore = initializeFirestore(app, { experimentalForceLongPolling: true }, databaseId);
  } catch {
    firestore = getFirestore(app, databaseId);
  }

  return { auth, firestore };
}

/** null tant que le fichier .env n'est pas rempli : l'application reste alors purement locale. */
export const firebase = connect();
