import type { DocumentId } from "../domain/documentId";
import type { AuthUser, Profile, Role } from "../domain/types";

export type SignUpInput = { name: string; document: DocumentId; password: string; role: Role; consent: boolean; accessCode?: string; /** Só ponto de acolhimento. */ address?: string };

/** O que as telas precisam da conta, sem saber que por trás está o Firebase. */
export interface AccountRepository {
  /** false quando o build não tem as variáveis do Firebase. */
  readonly available: boolean;
  /** "existing": o documento já tinha conta completa com essa senha; só entrou, nada foi criado. */
  signUp(input: SignUpInput): Promise<"created" | "existing">;
  signIn(document: DocumentId, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Apaga a conta e tudo ligado a ela, pelo servidor (issue #147). */
  deleteAccount(): Promise<void>;
  /** "Limpar meu histórico": anonimiza os alertas que ela enviou (issue #147). */
  clearHistory(): Promise<void>;
  /** E-mail de recuperação mascarado (m***@g***.com) ou null; o app nunca recebe o e-mail inteiro (issue #154). */
  recoveryEmail(): Promise<string | null>;
  /**
   * Cadastra, troca (email) ou remove (null) o e-mail de recuperação. Pede a
   * senha atual: o servidor só aceita com login recente. Devolve o novo valor mascarado.
   */
  setRecoveryEmail(currentPassword: string, email: string | null): Promise<string | null>;
  /** Confere a senha atual e renova o login, para ações que o servidor só aceita com login recente. */
  confirmPassword(currentPassword: string): Promise<void>;
  /** Troca o nome mostrado no app. */
  updateName(name: string): Promise<void>;
  /** Troca a senha depois de conferir a atual. */
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  /** "Esqueceu a senha?" com CPF ou CNPJ: o servidor responde igual exista ou não a conta ou o e-mail. */
  requestPasswordReset(document: string): Promise<void>;
  currentUser(): AuthUser | null;
  onUserChanged(listener: (user: AuthUser | null) => void): () => void;
  loadProfile(uid: string): Promise<Profile | null>;
  isAdmin(uid: string): Promise<boolean>;
}
