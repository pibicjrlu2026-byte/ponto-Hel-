import { createUserWithEmailAndPassword, deleteUser, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, type WithFieldValue } from "firebase/firestore";
import { sha256Hex } from "@/shared/crypto";
import { firebaseConfigured, getFirebase } from "@/shared/firebase/client";
import { loginIdFromCpf } from "../domain/cpfLogin";
import { CONSENT_VERSION, type Profile, type UserDoc } from "../domain/types";
import type { AccountRepository } from "./AccountRepository";

const loginId = (cpf: string) => loginIdFromCpf(cpf, sha256Hex);
const userRef = (uid: string) => doc(getFirebase().db, "users", uid);

/**
 * Conta só pelo Firebase Auth com CPF e senha: sem contas de demonstração nem
 * login local paralelo (issues #34 e #36).
 */
export const firebaseAccountRepository: AccountRepository = {
  available: firebaseConfigured,

  async signUp({ name, cpf, password, role }) {
    const { auth } = getFirebase();
    const { user } = await createUserWithEmailAndPassword(auth, await loginId(cpf), password);
    const profile: WithFieldValue<UserDoc> = {
      name: name.trim(),
      role,
      consentVersion: CONSENT_VERSION,
      consentAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(userRef(user.uid), profile);
    } catch (e) {
      // Não deixa conta sem perfil: sem ele a pessoa não consegue usar o app.
      await deleteUser(user).catch(() => undefined);
      throw e;
    }
  },

  async signIn(cpf, password) {
    await signInWithEmailAndPassword(getFirebase().auth, await loginId(cpf), password);
  },

  async signOut() {
    await signOut(getFirebase().auth);
  },

  /** Exclusão de conta pela própria pessoa (LGPD, issue #77). */
  async deleteAccount() {
    const user = getFirebase().auth.currentUser;
    if (!user) return;
    await deleteDoc(userRef(user.uid));
    await deleteUser(user);
  },

  currentUser() {
    const user = getFirebase().auth.currentUser;
    return user ? { uid: user.uid } : null;
  },

  onUserChanged(listener) {
    return onAuthStateChanged(getFirebase().auth, (user) => listener(user ? { uid: user.uid } : null));
  },

  async loadProfile(uid) {
    const snap = await getDoc(userRef(uid));
    if (!snap.exists()) return null;
    const { name, role } = snap.data() as UserDoc;
    return { name, role } satisfies Profile;
  },

  /** admins/{uid} é gerenciado só pelo console; sem permissão de leitura, não é admin. */
  async isAdmin(uid) {
    try {
      return (await getDoc(doc(getFirebase().db, "admins", uid))).exists();
    } catch {
      return false;
    }
  },
};
