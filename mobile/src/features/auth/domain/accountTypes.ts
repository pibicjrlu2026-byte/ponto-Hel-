import { hasValidName } from "@/shared/validation/text";
import { DocumentId, documentLabel, type DocumentKind } from "./documentId";
import { emailProblem } from "./email";
import { passwordProblem } from "./password";
import type { Role } from "./types";

/** Campos que um tipo de conta pode pedir no cadastro, na ordem em que aparecem. */
export type SignUpField = "name" | "document" | "email" | "password";

/**
 * Tipo de conta (issue #187, aberto para extensão): cada tipo diz seus campos,
 * documentos aceitos e se exige e-mail confirmado. As telas e a validação leem
 * daqui, sem "if estabelecimento" espalhado.
 */
export type AccountType = {
  role: Role;
  label: string;
  nameLabel: string;
  documents: readonly DocumentKind[];
  /** E-mail obrigatório e confirmado por código antes de usar o app (issue #181). */
  requiresVerifiedEmail: boolean;
  fields: readonly SignUpField[];
  consentText: string;
};

export const ACCOUNT_TYPES: Record<Role, AccountType> = {
  user: {
    role: "user",
    label: "Usuária",
    nameLabel: "Nome",
    documents: ["cpf"],
    requiresVerifiedEmail: false,
    fields: ["name", "document", "password"],
    consentText:
      "Guardamos só seu nome e um resumo do CPF. Sua localização vai apenas para quem recebe seu alerta. " +
      "Você pode excluir a conta quando quiser, em Minha conta.",
  },
  company: {
    role: "company",
    label: "Estabelecimento",
    nameLabel: "Nome do estabelecimento",
    documents: ["cnpj", "cpf"],
    requiresVerifiedEmail: true,
    fields: ["name", "document", "email", "password"],
    consentText:
      "Guardamos o nome do estabelecimento, um resumo do documento e o e-mail, usado para confirmar a conta e recuperar a senha. " +
      "Você pode excluir a conta quando quiser, em Minha conta.",
  },
};

export const ACCOUNT_TYPE_LIST: readonly AccountType[] = Object.values(ACCOUNT_TYPES);

/** Quem cria a conta: usuária, estabelecimento ou pesquisadora (conta pessoal da equipe, sem disfarce). */
export type SignUpProfile = Role | "team";
export const SIGN_UP_LABELS: Record<SignUpProfile, string> = { user: "Usuária", company: "Estabelecimento", team: "Sou pesquisadora" };

/**
 * Opções do cadastro conforme o aparelho: o celular da usuária (com disfarce)
 * não cria estabelecimento, e o do estabelecimento não cria usuária (ela
 * precisa do disfarce primeiro). A pesquisadora pode em qualquer um.
 */
export function signUpProfiles(mode: "user" | "company" | null): SignUpProfile[] {
  if (mode === "user") return ["user", "team"];
  if (mode === "company") return ["company", "team"];
  return ["user", "company", "team"];
}

/** Documentos aceitos no login: qualquer um que algum tipo de conta use. */
export const LOGIN_DOCUMENTS: readonly DocumentKind[] = ["cpf", "cnpj"];

export type SignUpForm = { role: Role; name: string; document: string; email: string; password: string; consent: boolean };

export const emptySignUp = (role: Role = "user"): SignUpForm => ({ role, name: "", document: "", email: "", password: "", consent: false });

export const documentFieldLabel = (type: AccountType) => documentLabel(type.documents);

function fieldProblem(type: AccountType, field: SignUpField, form: SignUpForm): string | null {
  switch (field) {
    case "name":
      return hasValidName(form.name) ? null : type.role === "company" ? "Informe o nome do estabelecimento." : "Informe seu nome.";
    case "document":
      return DocumentId.parse(form.document, type.documents) ? null : `${documentFieldLabel(type)} inválido. Confira os números.`;
    case "email":
      return emailProblem(form.email);
    case "password":
      return passwordProblem(form.password);
  }
}

/** Primeiro problema do cadastro, ou null se dá para enviar. */
export function signUpProblem(form: SignUpForm): string | null {
  const type = ACCOUNT_TYPES[form.role];
  for (const field of type.fields) {
    const problem = fieldProblem(type, field, form);
    if (problem) return problem;
  }
  return form.consent ? null : "Para criar a conta, confirme que leu e concorda com o uso dos dados.";
}

/**
 * Documentos aceitos no Entrar para o perfil escolhido: a usuária entra só com
 * CPF; CNPJ aparece só para estabelecimento. Antes de escolher, só CPF.
 */
export const loginDocuments = (role: Role | null): readonly DocumentKind[] => (role ? ACCOUNT_TYPES[role].documents : ACCOUNT_TYPES.user.documents);

/** Login: só confere o documento aceito para o perfil (CPF; ou CNPJ, se estabelecimento). */
export function signInProblem(document: string, accepted: readonly DocumentKind[] = LOGIN_DOCUMENTS): string | null {
  return DocumentId.parse(document, accepted) ? null : `${documentLabel(accepted)} inválido. Confira os números.`;
}
