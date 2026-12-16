import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { apiRequest } from "@/shared/api/client";
import { sha256Hex } from "@/shared/crypto";
import { firebaseConfigured, getFirebase } from "@/shared/firebase/client";
import { onlyDigits } from "@/shared/validation/text";
import type { DocumentId } from "../domain/documentId";
import type { Profile, UserDoc } from "../domain/types";
import type { AccountRepository } from "./AccountRepository";

/** Apagar tudo pode levar mais que uma chamada comum. */
const ACCOUNT_TIMEOUT_MS = 30_000;

const loginId = (document: DocumentId) => document.loginId(sha256Hex);
/** Guarda o documento do login, para a própria pessoa conferir. Falhar aqui não atrapalha a entrada: tenta no próximo login. */
const rememberDocument = (document: DocumentId) =>
  void apiRequest<unknown>("/api/me?action=login-document", { method: "POST", auth: true, body: { document: document.digits } }).catch(() => undefined);
const userRef = (uid: string) => doc(getFirebase().db, "users", uid);

const errorCode = (e: unknown) => (typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "");

/**
 * Cria o login ou retoma um cadastro que parou no meio: se a rede caiu depois
 * de criar o login e antes de gravar o perfil (e o login não pôde ser apagado),
 * o documento ficaria preso em "Já existe uma conta". Com a mesma senha, entra
 * e devolve o usuário para gravar o perfil. Devolve null se a conta já estava
 * completa (fica só logada); com outra senha, o erro original.
 */
async function createOrResume(id: string, password: string) {
  const { auth } = getFirebase();
  try {
    return { user: (await createUserWithEmailAndPassword(auth, id, password)).user, created: true };
  } catch (e) {
    if (errorCode(e) !== "auth/email-already-in-use") throw e;
    const cred = await signInWithEmailAndPassword(auth, id, password).catch(() => {
      throw e;
    });
    const existing = await getDoc(userRef(cred.user.uid));
    return existing.exists() ? null : { user: cred.user, created: false };
  }
}

/**
 * Conta só pelo Firebase Auth com CPF ou CNPJ e senha: sem contas de
 * demonstração nem login local paralelo (issues #34, #36 e #181).
 */
export const firebaseAccountRepository: AccountRepository = {
  available: firebaseConfigured,

  async signUp({ name, document, password, role, consent, accessCode, address }) {
    const { auth } = getFirebase();
    const id = await loginId(document);
    const account = await createOrResume(id, password);
    if (!account) {
      // Conta já completa com essa senha: só entrou.
      rememberDocument(document);
      return "existing";
    }
    await apiRequest("/api/me?action=register-account", {
      method: "POST",
      auth: true,
      body: {
        name: name.trim(),
        role,
        document: document.digits,
        consent,
        ...(address ? { address } : {}),
        ...(accessCode ? { accessCode } : {}),
      },
    });
    return "created";
  },

  async signIn(document, password) {
    await signInWithEmailAndPassword(getFirebase().auth, await loginId(document), password);
    rememberDocument(document);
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
    await apiRequest<unknown>("/api/me?action=delete-account", { method: "POST", auth: true, body: {}, timeoutMs: ACCOUNT_TIMEOUT_MS });
    await signOut(auth).catch(() => undefined);
  },

  async clearHistory() {
    await apiRequest<unknown>("/api/me?action=clear-history", { method: "POST", auth: true, body: {}, timeoutMs: ACCOUNT_TIMEOUT_MS });
  },

  async recoveryEmail() {
    const res = await apiRequest<{ email: string | null }>("/api/me?action=recovery-email", { auth: true });
    return res?.email ?? null;
  },

  async confirmPassword(currentPassword) {
    const user = getFirebase().auth.currentUser;
    if (!user?.email) throw Object.assign(new Error("Sem login"), { code: "auth/requires-recent-login" });
    // O login (e-mail interno derivado do CPF ou CNPJ) já está na sessão; ela só digita a senha.
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await user.getIdToken(true);
  },

  async updateName(name) {
    const user = getFirebase().auth.currentUser;
    if (!user) throw Object.assign(new Error("Sem login"), { code: "auth/requires-recent-login" });
    await updateDoc(userRef(user.uid), { name });
  },

  async changePassword(currentPassword, newPassword) {
    await firebaseAccountRepository.confirmPassword(currentPassword);
    await updatePassword(getFirebase().auth.currentUser!, newPassword);
  },

  async setRecoveryEmail(currentPassword, email) {
    await firebaseAccountRepository.confirmPassword(currentPassword);
    const res = email
      ? await apiRequest<{ email: string | null }>("/api/me?action=recovery-email", { method: "POST", auth: true, body: { email } })
      : await apiRequest<{ email: string | null }>("/api/me?action=recovery-email-remove", { method: "POST", auth: true, body: {} });
    return res?.email ?? null;
  },

  async requestPasswordReset(document) {
    await apiRequest<unknown>("/api/password-reset", { method: "POST", body: { document: onlyDigits(document) } });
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
    const { name, role, emailVerifiedAt } = snap.data() as UserDoc;
    return (role === "company" ? { name, role, emailVerified: Boolean(emailVerifiedAt) } : { name, role }) satisfies Profile;
  },

  /** admins/{uid} é gerenciado só pelo backend; sem permissão de leitura, não é admin. */
  async isAdmin(uid) {
    try {
      return (await getDoc(doc(getFirebase().db, "admins", uid))).exists();
    } catch (e) {
      if (errorCode(e) === "permission-denied") return false;
      // Sem rede não dá para saber: quem chama fica com o último acesso confirmado.
      throw e;
    }
  },
};
