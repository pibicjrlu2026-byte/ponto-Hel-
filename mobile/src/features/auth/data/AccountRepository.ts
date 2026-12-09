import type { AuthUser, Profile, Role } from "../domain/types";

export type SignUpInput = { name: string; cpf: string; password: string; role: Role };

/** O que as telas precisam da conta, sem saber que por trás está o Firebase. */
export interface AccountRepository {
  /** false quando o build não tem as variáveis do Firebase. */
  readonly available: boolean;
  signUp(input: SignUpInput): Promise<void>;
  signIn(cpf: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Apaga a conta e tudo ligado a ela, pelo servidor (issue #147). */
  deleteAccount(): Promise<void>;
  /** "Limpar meu histórico": anonimiza os alertas que ela enviou (issue #147). */
  clearHistory(): Promise<void>;
  currentUser(): AuthUser | null;
  onUserChanged(listener: (user: AuthUser | null) => void): () => void;
  loadProfile(uid: string): Promise<Profile | null>;
  isAdmin(uid: string): Promise<boolean>;
}
