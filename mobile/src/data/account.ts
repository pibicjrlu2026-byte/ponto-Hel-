import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import * as Crypto from "expo-crypto";
import { loginIdFromCpf } from "@/domain/cpfLogin";
import { CONSENT_VERSION, type Role } from "@/domain/models";
import { getFirebase } from "@/data/firebase";

export type { Role };
export type Profile = { name: string; role: Role };

const sha256Hex = (text: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);

/**
 * Cadastro com CPF e senha, só pelo Firebase Auth: sem contas de demonstração
 * nem login local paralelo (issues #34 e #36). O papel é gravado uma única vez.
 */
export async function signUp(name: string, cpf: string, password: string, role: Role): Promise<User> {
  const { auth, db } = getFirebase();
  const cred = await createUserWithEmailAndPassword(auth, await loginIdFromCpf(cpf, sha256Hex), password);
  try {
    await setDoc(doc(db, "users", cred.user.uid), {
      name: name.trim(),
      role,
      consentVersion: CONSENT_VERSION,
      consentAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
  } catch (e) {
    await deleteUser(cred.user).catch(() => undefined); // não deixa conta sem perfil
    throw e;
  }
  return cred.user;
}

export async function signIn(cpf: string, password: string): Promise<User> {
  const { auth } = getFirebase();
  return (await signInWithEmailAndPassword(auth, await loginIdFromCpf(cpf, sha256Hex), password)).user;
}

export async function signOutEverywhere(): Promise<void> {
  await signOut(getFirebase().auth);
}

export function currentUser(): User | null {
  return getFirebase().auth.currentUser;
}

export async function loadProfile(uid: string): Promise<Profile | null> {
  const snap = await getDoc(doc(getFirebase().db, "users", uid));
  return snap.exists() ? (snap.data() as Profile) : null;
}

export async function isAdmin(uid: string): Promise<boolean> {
  try {
    return (await getDoc(doc(getFirebase().db, "admins", uid))).exists();
  } catch {
    return false;
  }
}

/** Exclusão de conta pela própria pessoa (LGPD, issue #77). */
export async function deleteAccount(): Promise<void> {
  const { auth, db } = getFirebase();
  const user = auth.currentUser;
  if (!user) return;
  await deleteDoc(doc(db, "users", user.uid));
  await deleteUser(user);
}

export function authErrorMessage(e: unknown): string {
  const code = typeof e === "object" && e && "code" in e ? String((e as { code: unknown }).code) : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "CPF ou senha incorretos.";
    case "auth/email-already-in-use":
      return "Já existe uma conta com esse CPF.";
    case "auth/weak-password":
      return "Senha fraca. Use pelo menos 8 caracteres, com letras e números.";
    case "auth/too-many-requests":
      return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
    case "auth/network-request-failed":
      return "Sem conexão com a internet.";
    case "auth/requires-recent-login":
      return "Por segurança, saia e entre de novo antes de excluir a conta.";
    default:
      return "Não foi possível concluir. Tente de novo.";
  }
}
