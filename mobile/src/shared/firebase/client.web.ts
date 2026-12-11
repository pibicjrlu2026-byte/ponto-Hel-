import { getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import * as firebaseAuth from "firebase/auth";
import { initializeAuth, type Auth, type Persistence } from "firebase/auth";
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

// Os tipos de "firebase/auth" no projeto são os do React Native; no bundle web
// o módulo é o do navegador e traz estas persistências.
const browserAuth = firebaseAuth as unknown as { indexedDBLocalPersistence: Persistence; browserLocalPersistence: Persistence };

/**
 * Web app: sessão no IndexedDB desta origem (ou localStorage). Sem o resolvedor
 * de popup/redirect do getAuth, que carregaria apis.google.com (barrado pela CSP
 * e desnecessário: o login é por CPF e senha).
 */
export function getFirebase(): Services {
  if (!firebaseConfigured) {
    throw new Error("Firebase não configurado. Preencha as variáveis EXPO_PUBLIC_FIREBASE_* (veja .env.example).");
  }
  if (services) return services;
  const app = getApps().length ? getApp() : initializeApp(config);
  const auth = initializeAuth(app, { persistence: [browserAuth.indexedDBLocalPersistence, browserAuth.browserLocalPersistence] });
  const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  services = { auth, db };
  return services;
}
