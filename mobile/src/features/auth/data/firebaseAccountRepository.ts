import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, type WithFieldValue } from "firebase/firestore";
import { apiRequest } from "@/shared/api/client";
import { sha256Hex } from "@/shared/crypto";
import { firebaseConfigured, getFirebase } from "@/shared/firebase/client";
import { onlyDigits } from "@/shared/validation/text";
import { loginIdFromCpf } from "../domain/cpfLogin";
import { CONSENT_VERSION, type Profile, type UserDoc } from "../domain/types";
import type { AccountRepository } from "./AccountRepository";

/** Apagar tudo pode levar mais que uma chamada comum. */
const ACCOUNT_TIMEOUT_MS = 30_000;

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

  /**
   * Exclusão de conta pela própria pessoa (LGPD, issues #77 e #147). O servidor
   * anonimiza os alertas e apaga contatos, convites, aparelhos, perfil e login;
   * aqui só encerra a sessão. Se a API falhar, nada é apagado pela metade.
   */
  async deleteAccount() {
    const { auth } = getFirebase();
    if (!auth.currentUser) return;
    await apiRequest<unknown>("/api/me?action=delete-account", { method: "POST", auth: true, timeoutMs: ACCOUNT_TIMEOUT_MS });
    await signOut(auth).catch(() => undefined);
  },

  async clearHistory() {
    await apiRequest<unknown>("/api/me?action=clear-history", { method: "POST", auth: true, timeoutMs: ACCOUNT_TIMEOUT_MS });
  },

  async recoveryEmail() {
    const res = await apiRequest<{ email: string | null }>("/api/me?action=recovery-email", { auth: true });
    return res?.email ?? null;
  },

  async setRecoveryEmail(currentPassword, email) {
    const { auth } = getFirebase();
    const user = auth.currentUser;
    if (!user?.email) throw Object.assign(new Error("Sem login"), { code: "auth/requires-recent-login" });
    // O login (e-mail interno derivado do CPF) já está na sessão; ela só digita a senha.
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await user.getIdToken(true);
    const res = email
      ? await apiRequest<{ email: string | null }>("/api/me?action=recovery-email", { method: "POST", auth: true, body: { email } })
      : await apiRequest<{ email: string | null }>("/api/me?action=recovery-email-remove", { method: "POST", auth: true });
    return res?.email ?? null;
  },

  async requestPasswordReset(cpf) {
    await apiRequest<unknown>("/api/password-reset", { method: "POST", body: { cpf: onlyDigits(cpf) } });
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
