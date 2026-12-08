import { getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import { getReactNativePersistence, initializeAuth, type Auth } from "firebase/auth";
import { initializeFirestore, type Firestore } from "firebase/firestore";
import * as SecureStore from "expo-secure-store";
import { createChunkedStorage } from "./chunkedStorage";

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

/**
 * Ponto único de acesso ao Firebase: inicializa uma vez, sob demanda.
 * A sessão fica no armazenamento seguro do aparelho (Keystore), não em texto
 * puro (issues #35 e #69). Nada de senha ou PIN fica salvo.
 */
export function getFirebase(): Services {
  if (!firebaseConfigured) {
    throw new Error("Firebase não configurado. Preencha as variáveis EXPO_PUBLIC_FIREBASE_* (veja .env.example).");
  }
  if (services) return services;
  const app = getApps().length ? getApp() : initializeApp(config);
  const auth = initializeAuth(app, {
    persistence: getReactNativePersistence(createChunkedStorage(SecureStore)),
  });
  const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  services = { auth, db };
  return services;
}
