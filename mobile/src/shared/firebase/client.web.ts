import { getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { initializeFirestore, type Firestore } from "firebase/firestore";

const config: FirebaseOptions = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

type Services = { auth: Auth; db: Firestore };
let services: Services | null = null;

/** Web app: no navegador o getAuth guarda a sessão no IndexedDB desta origem. */
export function getFirebase(): Services {
  if (!firebaseConfigured) {
    throw new Error("Firebase não configurado. Preencha as variáveis EXPO_PUBLIC_FIREBASE_* (veja .env.example).");
  }
  if (services) return services;
  const app = getApps().length ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  services = { auth, db };
  return services;
}
