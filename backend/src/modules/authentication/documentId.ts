import { createHash } from "node:crypto";

export type DocumentKind = "cpf" | "cnpj";

const CPF_DIGITS = 11;
const CNPJ_DIGITS = 14;
const CNPJ_FIRST_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const CNPJ_SECOND_WEIGHTS = [6, ...CNPJ_FIRST_WEIGHTS];
const LOGIN_HASH_LENGTH = 40;
const LOGIN_SCHEMES: Record<DocumentKind, { salt: string; domain: string }> = {
  cpf: { salt: "ponto-helo:cpf:v1", domain: "cpf.pontohelo.invalid" },
  cnpj: { salt: "ponto-helo:cnpj:v1", domain: "cnpj.pontohelo.invalid" },
};

const onlyDigits = (value: string) => value.replace(/\D/g, "");

export function isValidCpf(value: string): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== CPF_DIGITS || /^(\d)\1{10}$/.test(cpf)) return false;
  const checkDigit = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return checkDigit(9) === Number(cpf[9]) && checkDigit(10) === Number(cpf[10]);
}

export function isValidCnpj(value: string): boolean {
  const cnpj = onlyDigits(value);
  if (cnpj.length !== CNPJ_DIGITS || /^(\d)\1{13}$/.test(cnpj)) return false;
  const checkDigit = (weights: number[]) => {
    const rest = weights.reduce((sum, weight, i) => sum + weight * Number(cnpj[i]), 0) % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return checkDigit(CNPJ_FIRST_WEIGHTS) === Number(cnpj[12]) && checkDigit(CNPJ_SECOND_WEIGHTS) === Number(cnpj[13]);
}

export function documentKind(value: unknown): DocumentKind | null {
  if (typeof value !== "string" || value.length > 32) return null;
  const digits = onlyDigits(value);
  if (digits.length === CPF_DIGITS) return isValidCpf(digits) ? "cpf" : null;
  if (digits.length === CNPJ_DIGITS) return isValidCnpj(digits) ? "cnpj" : null;
  return null;
}

export function normalizedDocument(value: string): string {
  return onlyDigits(value);
}

export function loginIdFromDocument(document: string): string {
  const kind = documentKind(document);
  if (!kind) throw new Error("Documento inválido");
  return loginIdFor(kind, onlyDigits(document));
}

/** Tipo do documento pelo login interno, que não traz os números. */
export function loginKind(loginId: string | null): DocumentKind | null {
  const domain = loginId?.toLowerCase().split("@")[1];
  return (Object.keys(LOGIN_SCHEMES) as DocumentKind[]).find((kind) => LOGIN_SCHEMES[kind].domain === domain) ?? null;
}

export function loginIdFromCpf(cpf: string): string {
  if (!isValidCpf(cpf)) throw new Error("CPF inválido");
  return loginIdFor("cpf", onlyDigits(cpf));
}

/** Só o seed local pode usar o CPF administrativo excepcional, que não é um CPF válido. */
export function adminSeedLoginId(): string {
  return loginIdFor("cpf", "11111111111");
}

function loginIdFor(kind: DocumentKind, digits: string): string {
  const { salt, domain } = LOGIN_SCHEMES[kind];
  const hash = createHash("sha256").update(`${salt}:${digits}`).digest("hex");
  return `${hash.slice(0, LOGIN_HASH_LENGTH)}@${domain}`;
}
