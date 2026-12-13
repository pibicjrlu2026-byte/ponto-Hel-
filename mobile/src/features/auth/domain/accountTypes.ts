import { hasValidName } from "@/shared/validation/text";
import { DocumentId, documentLabel, type DocumentKind } from "./documentId";
import { emailProblem } from "./email";
import { passwordProblem } from "./password";
import type { Role } from "./types";

/** Campos que um tipo de conta pode pedir no cadastro, na ordem em que aparecem. */
export type SignUpField = "name" | "document" | "email" | "researcherCode" | "adminInviteCode" | "password";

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
    fields: ["name", "document", "researcherCode", "adminInviteCode", "password"],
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

/** Perfis que podem criar uma conta; pesquisadora e admin são acessos da conta pessoal. */
export type SignUpProfile = Role;
export const SIGN_UP_LABELS: Record<SignUpProfile, string> = { user: "Usuária", company: "Estabelecimento" };

/**
 * Opções do cadastro conforme o aparelho: o celular da usuária (com disfarce)
 * não cria estabelecimento, e o do estabelecimento não cria usuária (ela
 * precisa do disfarce primeiro).
 */
export function signUpProfiles(mode: "user" | "company" | null): SignUpProfile[] {
  if (mode === "user") return ["user"];
  if (mode === "company") return ["company"];
  return ["user", "company"];
}

/** Documentos aceitos no login: CPF de conta pessoal/admin ou CNPJ/CPF de estabelecimento. */
export const LOGIN_DOCUMENTS: readonly DocumentKind[] = ["cpf", "cnpj"];

export type SignUpForm = { role: Role; name: string; document: string; email: string; researcherCode: string; adminInviteCode: string; password: string; consent: boolean };

export const emptySignUp = (role: Role = "user"): SignUpForm => ({ role, name: "", document: "", email: "", researcherCode: "", adminInviteCode: "", password: "", consent: false });

export const documentFieldLabel = (type: AccountType) => documentLabel(type.documents);

function fieldProblem(type: AccountType, field: SignUpField, form: SignUpForm): string | null {
  switch (field) {
    case "name":
      return hasValidName(form.name) ? null : type.role === "company" ? "Informe o nome do estabelecimento." : "Informe seu nome.";
    case "document":
      return DocumentId.parse(form.document, type.documents) ? null : `${documentFieldLabel(type)} inválido. Confira os números.`;
    case "email":
      return emailProblem(form.email);
    case "researcherCode":
      return form.researcherCode.trim().length <= 40 ? null : "O código de pesquisadora deve ter até 40 caracteres.";
    case "adminInviteCode":
      return form.adminInviteCode.trim().length <= 40 ? null : "O código de convite deve ter até 40 caracteres.";
    case "password":
      return passwordProblem(form.password);
  }
}

/** Primeiro problema do cadastro, ou null se dá para enviar. */
export function signUpProblem(form: SignUpForm): string | null {
  const type = ACCOUNT_TYPES[form.role];
  if (form.researcherCode.trim() && form.adminInviteCode.trim()) return "Informe apenas um código: pesquisadora ou administração.";
  for (const field of type.fields) {
    const problem = fieldProblem(type, field, form);
    if (problem) return problem;
  }
  return form.consent ? null : "Para criar a conta, confirme que leu e concorda com o uso dos dados.";
}

/** Login unificado: o nível de acesso é carregado depois da autenticação. */
export function signInProblem(document: string, accepted: readonly DocumentKind[] = LOGIN_DOCUMENTS): string | null {
  return DocumentId.parseForLogin(document, accepted) ? null : `${documentLabel(accepted)} inválido. Confira os números.`;
}
