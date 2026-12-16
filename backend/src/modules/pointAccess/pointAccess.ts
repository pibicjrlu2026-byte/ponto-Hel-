import { randomInt } from "node:crypto";
import type { Clock } from "../../shared/clock.js";
import { HttpError } from "../../shared/http/httpError.js";
import { documentKind, loginIdFromDocument, normalizedDocument, type DocumentKind } from "../authentication/documentId.js";
import type { IdentityFingerprint } from "../authentication/identityFingerprint.js";
import type { LoginDocumentStore } from "../account/loginDocument.js";
import { CONSENT_VERSION } from "../accountRegistration/registerAccount.js";

/**
 * Conta do ponto criada pela equipe no cadastro. Ela nasce com uma senha
 * provisória, guardada cifrada até o primeiro login do ponto: depois some.
 */

/** O que a equipe passa ao ponto. `document` é null quando o login é o CPF de quem responde, que a equipe não vê. */
export type AccessInfo = { document: string | null; password: string };

export type NewPointAccount = {
  uid: string;
  visitId: string;
  document: string;
  kind: DocumentKind;
  identityFingerprint: string | undefined;
  password: string;
  createdBy: string;
  at: number;
};
export type VisitAccess = { createdBy: string; pointUid: string | null; rejected: boolean };
export type StartResult = { temporaryPassword: boolean; needsConsent: boolean };

export interface PointAccessStore {
  visit(id: string): Promise<VisitAccess | null>;
  /** Quem cadastrou o local que virou este ponto. */
  authorOf(pointUid: string): Promise<string | null>;
  hasProfile(uid: string): Promise<boolean>;
  /** Conta, ponto em análise, ligação com o cadastro e senha provisória, tudo ou nada. */
  createAccount(account: NewPointAccount): Promise<"created" | "visit_changed">;
  firstAccess(uid: string): Promise<(AccessInfo & { createdAtMs: number }) | null>;
  clearFirstAccess(uid: string): Promise<void>;
  /** null: não é conta de ponto. Apaga a senha provisória e garante que o ponto existe. */
  start(uid: string, options: { consentVersion: string | null; passwordChanged: boolean; territory: string; at: number }): Promise<StartResult | null>;
}

export interface PointLogins {
  createUser(email: string, password: string): Promise<{ uid: string }>;
  getUserByEmail(email: string): Promise<{ uid: string }>;
  updateUser(uid: string, props: { password: string }): Promise<unknown>;
  lookupMany(uids: string[]): Promise<{ lastLoginMs: number | null }[]>;
}

type Access = { isAdmin(uid: string): Promise<boolean>; isStaff(uid: string): Promise<boolean> };

// Sem 0/O, 1/l/I: a senha é lida em voz alta ou copiada do papel.
const LETTERS = "abcdefghjkmnpqrstuvwxyz";
const DIGITS = "23456789";
const pick = (from: string, n: number) => Array.from({ length: n }, () => from[randomInt(from.length)]).join("");
/** "kmtr-4829-pxhw": fácil de ditar e longa o bastante (cerca de 48 bits). */
export const temporaryPassword = () => `${pick(LETTERS, 4)}-${pick(DIGITS, 4)}-${pick(LETTERS, 4)}`;

const codeOf = (e: unknown) => (e as { code?: unknown } | null)?.code;
const alreadyHasAccount = () => new HttpError(409, "Este documento já tem conta no app. O ponto dele já está na lista");

export class ManagePointAccess {
  constructor(
    private readonly access: Access,
    private readonly store: PointAccessStore,
    private readonly logins: PointLogins,
    private readonly fingerprint: Pick<IdentityFingerprint, "forDocument">,
    private readonly clock: Clock,
    private readonly territory: string,
    private readonly documents: Pick<LoginDocumentStore, "save">,
    private readonly newPassword: () => string = temporaryPassword,
  ) {}

  /** Antes de gravar o cadastro: documento com conta pronta não gera outra. */
  async assertFree(document: string): Promise<void> {
    const uid = await this.uidOf(loginIdFromDocument(document));
    if (uid && (await this.store.hasProfile(uid))) throw alreadyHasAccount();
  }

  /** Cria a conta do local já cadastrado. Repetir devolve a mesma senha enquanto ninguém entrou. */
  async issueFor(actor: string, visitId: string, document: string): Promise<AccessInfo | null> {
    const visit = await this.store.visit(visitId);
    if (!visit) throw new HttpError(404, "Cadastro não encontrado");
    if (visit.rejected) throw new HttpError(409, "Os dados deste cadastro foram recusados. Corrija antes de gerar o acesso");
    if (visit.pointUid) return this.pending(visit.pointUid);
    const kind = documentKind(document);
    if (!kind) throw new HttpError(422, "Confira o CNPJ ou o CPF");
    const digits = normalizedDocument(document);
    const email = loginIdFromDocument(digits);
    const password = this.newPassword();
    const uid = await this.claimLogin(email, password);
    const created = await this.store.createAccount({
      uid, visitId, document: digits, kind, password, createdBy: actor, at: this.clock.now(),
      identityFingerprint: this.fingerprint.forDocument(digits),
    });
    if (created === "visit_changed") throw new HttpError(409, "Este cadastro já tem conta. Atualize a lista");
    // Se falhar, o documento é guardado quando o ponto entrar.
    await this.documents.save(uid, digits).catch(() => undefined);
    return { document: kind === "cnpj" ? digits : null, password };
  }

  /** POST point-access: quem cadastrou, ou a administração, gera o acesso de um cadastro que ficou sem documento. */
  async issue(actor: string, visitId: unknown, document: unknown): Promise<AccessInfo | null> {
    if (typeof visitId !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(visitId)) throw new HttpError(422, "Cadastro inválido");
    if (typeof document !== "string" || !documentKind(document)) throw new HttpError(422, "Confira o CNPJ ou o CPF");
    const visit = await this.store.visit(visitId);
    await this.assertCanSee(actor, visit?.createdBy ?? null);
    return this.issueFor(actor, visitId, document);
  }

  /** A senha provisória, só até o primeiro login; depois, null para todo mundo. */
  async read(actor: string, pointUid: unknown): Promise<AccessInfo | null> {
    if (typeof pointUid !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(pointUid)) throw new HttpError(422, "Ponto inválido");
    await this.assertCanSee(actor, await this.store.authorOf(pointUid));
    return this.pending(pointUid);
  }

  /** O app pode ter fechado antes de avisar o primeiro login: um login depois da criação da senha também conta. */
  private async pending(pointUid: string): Promise<AccessInfo | null> {
    const info = await this.store.firstAccess(pointUid);
    if (!info) return null;
    const [login] = await this.logins.lookupMany([pointUid]);
    if ((login?.lastLoginMs ?? 0) <= info.createdAtMs) return { document: info.document, password: info.password };
    await this.store.clearFirstAccess(pointUid);
    return null;
  }

  /** O ponto entrou: apaga a senha provisória, garante o cadastro e diz o que falta. */
  async start(uid: string, body: { consent?: unknown; passwordChanged?: unknown }): Promise<StartResult> {
    const result = await this.store.start(uid, {
      consentVersion: body.consent === true ? CONSENT_VERSION : null,
      passwordChanged: body.passwordChanged === true,
      territory: this.territory,
      at: this.clock.now(),
    });
    if (!result) throw new HttpError(403, "Só para contas de ponto de acolhimento");
    return result;
  }

  private async assertCanSee(actor: string, author: string | null) {
    const [staff, admin] = await Promise.all([this.access.isStaff(actor), this.access.isAdmin(actor)]);
    if (!admin && !(staff && author === actor)) throw new HttpError(403, "Só quem cadastrou o ponto e a administração veem o acesso");
  }

  private async uidOf(email: string): Promise<string | null> {
    try {
      return (await this.logins.getUserByEmail(email)).uid;
    } catch (e) {
      if (codeOf(e) === "auth/user-not-found") return null;
      throw e;
    }
  }

  /** Login sem perfil é resto de um cadastro interrompido: recebe a senha nova. */
  private async claimLogin(email: string, password: string): Promise<string> {
    const existing = await this.uidOf(email);
    if (!existing) return (await this.logins.createUser(email, password)).uid;
    if (await this.store.hasProfile(existing)) throw alreadyHasAccount();
    await this.logins.updateUser(existing, { password });
    return existing;
  }
}
