import { hasValidName } from "@/shared/validation/text";
import { DocumentId, documentLabel, type DocumentKind } from "./documentId";
import { emailProblem } from "./email";
import { passwordProblem } from "./password";
import type { Role } from "./types";

/** Campos que um tipo de conta pode pedir no cadastro, na ordem em que aparecem. */
export type SignUpField = "name" | "document" | "address" | "email" | "accessCode" | "password";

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
    fields: ["name", "document", "accessCode", "password"],
    consentText:
      "Guardamos só seu nome e seu CPF, cifrado. Só você vê o número completo; a administração vê só o meio. Sua localização vai apenas para quem recebe seu alerta. " +
      "Você pode excluir a conta quando quiser, em Perfil → Dados da conta.",
  },
  company: {
    role: "company",
    label: "Ponto de acolhimento",
    nameLabel: "Nome do ponto de acolhimento",
    documents: ["cnpj", "cpf"],
    requiresVerifiedEmail: true,
    fields: ["name", "document", "address", "email", "password"],
    consentText:
      "Guardamos o nome e o endereço do ponto de acolhimento, o documento, cifrado se for CPF, e o e-mail, usado para confirmar a conta e recuperar a senha. " +
      "Você pode excluir a conta quando quiser, em Perfil → Dados do ponto.",
  },
};

export const ACCOUNT_TYPE_LIST: readonly AccountType[] = Object.values(ACCOUNT_TYPES);

/** Escolhas do primeiro passo. Pesquisadora e administração são contas de usuária com código. */
export const SIGN_UP_CHOICES: readonly { role: Role; title: string; text: string }[] = [
  { role: "company", title: "Ponto de acolhimento", text: "Comércio ou serviço que vai receber e ajudar mulheres." },
  { role: "user", title: "Usuária", text: "Para encontrar um ponto e pedir ajuda. Quem tem código da equipe também escolhe aqui." },
];

/** Documentos aceitos no login: CPF de conta pessoal/admin ou CNPJ/CPF de estabelecimento. */
export const LOGIN_DOCUMENTS: readonly DocumentKind[] = ["cpf", "cnpj"];

export type SignUpForm = { role: Role; name: string; document: string; address: string; email: string; /** null: ainda não respondeu se tem código (só a usuária responde). */ hasCode: boolean | null; accessCode: string; password: string; consent: boolean };

export const emptySignUp = (role: Role = "user"): SignUpForm => ({ role, name: "", document: "", address: "", email: "", hasCode: null, accessCode: "", password: "", consent: false });

export const documentFieldLabel = (type: AccountType) => documentLabel(type.documents);

function fieldProblem(type: AccountType, field: SignUpField, form: SignUpForm): string | null {
  switch (field) {
    case "name":
      return hasValidName(form.name) ? null : type.role === "company" ? "Informe o nome do ponto de acolhimento." : "Informe seu nome.";
    case "document":
      return DocumentId.parse(form.document, type.documents) ? null : `${documentFieldLabel(type)} inválido. Confira os números.`;
    case "address":
      return form.address.trim().length >= 5 ? null : "Informe o endereço do ponto, com rua, número e bairro.";
    case "email":
      return emailProblem(form.email);
    case "accessCode":
      if (form.hasCode === null) return "Responda se você recebeu um código de acesso.";
      if (!form.hasCode) return null;
      if (!form.accessCode.trim()) return "Digite o código de acesso ou marque que não recebeu.";
      return form.accessCode.trim().length <= 40 ? null : "O código de acesso deve ter até 40 caracteres.";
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

/** Login unificado: o nível de acesso é carregado depois da autenticação. */
export function signInProblem(document: string, accepted: readonly DocumentKind[] = LOGIN_DOCUMENTS): string | null {
  return DocumentId.parseForLogin(document, accepted) ? null : `${documentLabel(accepted)} inválido. Confira os números.`;
}
