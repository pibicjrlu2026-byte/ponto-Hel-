import type { AdminDirectory, ProfileRepository } from "./ports.js";
import type { CompanyDocumentStore } from "../accountRegistration/ports.js";
import { documentKind, loginIdFromDocument, loginKind, normalizedDocument, type DocumentKind } from "../authentication/documentId.js";
import { HttpError } from "../../shared/http/httpError.js";

/** Documento com que a pessoa entra. Fica cifrado e só o servidor lê. */
export interface LoginDocumentStore {
  get(uid: string): Promise<string | null>;
  save(uid: string, digits: string): Promise<void>;
}
/** `document` é null enquanto a conta antiga não entra de novo: o servidor só tinha o resumo. */
export type LoginDocument = { kind: DocumentKind | null; document: string | null };

/** "•••.456.789-••": o começo e o fim nunca saem do servidor. */
export const maskCpf = (cpf: string) => `•••.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-••`;

export class ManageLoginDocument {
  constructor(
    private readonly store: LoginDocumentStore,
    private readonly profiles: ProfileRepository,
    private readonly companies: CompanyDocumentStore,
    private readonly admins: AdminDirectory,
  ) {}

  /** A própria pessoa vê o número completo. */
  async own(uid: string, authEmail: string | null): Promise<LoginDocument> {
    return { kind: loginKind(authEmail), document: await this.store.get(uid) };
  }

  /** Guarda o documento digitado ao entrar, se ele for mesmo o desta conta. */
  async remember(uid: string, authEmail: string | null, raw: unknown): Promise<void> {
    if (typeof raw !== "string" || !documentKind(raw)) throw new HttpError(422, "Confira o CPF ou o CNPJ");
    if (loginIdFromDocument(raw) !== authEmail?.toLowerCase()) throw new HttpError(403, "Este documento não é o da conta");
    const digits = normalizedDocument(raw);
    if ((await this.store.get(uid)) !== digits) await this.store.save(uid, digits);
    if (documentKind(digits) === "cnpj" && (await this.profiles.get(uid))?.role === "company") await this.companies.set(uid, digits);
  }

  /** A administração vê o CPF de outra pessoa só pelo meio. O CNPJ é público e vai inteiro. */
  async forAdmin(actor: string, uid: unknown): Promise<LoginDocument> {
    if (!(await this.admins.isAdmin(actor))) throw new HttpError(403, "Só a administração vê o documento");
    if (typeof uid !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new HttpError(422, "Conta inválida");
    const digits = await this.store.get(uid);
    const kind = digits ? documentKind(digits) : null;
    return { kind, document: digits && kind === "cpf" ? maskCpf(digits) : digits };
  }
}
