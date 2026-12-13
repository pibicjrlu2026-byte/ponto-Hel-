import { getAuth } from "firebase-admin/auth";
import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { adminSeedLoginId } from "../src/modules/authentication/documentId.js";
import { CONSENT_VERSION } from "../src/modules/accountRegistration/registerAccount.js";

async function seedAdmin() {
  const projectId = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT ?? "";
  if (
    process.env.NODE_ENV === "production" ||
    !projectId.startsWith("demo-") ||
    !process.env.FIREBASE_AUTH_EMULATOR_HOST ||
    !process.env.FIRESTORE_EMULATOR_HOST
  ) {
    throw new Error("O seed administrativo só pode ser executado nos emuladores Firebase de desenvolvimento/teste.");
  }
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!password || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error("Defina ADMIN_SEED_PASSWORD com uma senha de teste válida no ambiente local.");
  }

  const app = initializeApp({ projectId });
  const auth = getAuth(app);
  const db = getFirestore(app);
  const email = adminSeedLoginId();
  const existing = await auth.getUserByEmail(email).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "auth/user-not-found") return null;
    throw error;
  });
  const user = existing
    ? await auth.updateUser(existing.uid, { password, disabled: false })
    : await auth.createUser({ email, password });

  const now = FieldValue.serverTimestamp();
  const batch = db.batch();
  batch.set(db.doc(`users/${user.uid}`), {
    name: "Administração",
    role: "user",
    consentVersion: CONSENT_VERSION,
    consentAt: now,
    createdAt: now,
  });
  batch.set(db.doc(`admins/${user.uid}`), { grantedBy: "development-seed", createdAt: now });
  await batch.commit();
  console.log("Conta administrativa de teste pronta no emulador.");
}

seedAdmin().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Falha ao criar o seed administrativo.");
  process.exitCode = 1;
});
