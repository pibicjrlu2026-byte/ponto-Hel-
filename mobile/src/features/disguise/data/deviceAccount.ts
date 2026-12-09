import { EmailAuthProvider, reauthenticateWithCredential } from "firebase/auth";
import { loginIdFromCpf } from "@/features/auth/domain/cpfLogin";
import { sha256Hex } from "@/shared/crypto";
import { firebaseConfigured, getFirebase } from "@/shared/firebase/client";

/** O celular não tem conta conectada: não há como provar que o app é dela. */
export class NoDeviceAccountError extends Error {
  constructor() {
    super("no_device_account");
    this.name = "NoDeviceAccountError";
  }
}

const WRONG = Object.assign(new Error("wrong"), { code: "auth/invalid-credential" });

/**
 * Confere CPF e senha da conta que já está conectada neste celular, sem trocar
 * de conta (issue #144). Outra conta, mesmo válida, não serve: assim ninguém
 * recomeça o disfarce de outra pessoa criando uma conta própria.
 */
export async function confirmDeviceAccount(cpf: string, password: string): Promise<void> {
  if (!firebaseConfigured) throw new NoDeviceAccountError();
  const { auth } = getFirebase();
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user?.email) throw new NoDeviceAccountError();
  if (user.email !== (await loginIdFromCpf(cpf, sha256Hex))) throw WRONG;
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
}
