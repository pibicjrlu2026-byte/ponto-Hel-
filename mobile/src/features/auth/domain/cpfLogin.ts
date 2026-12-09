import { DocumentId, type Sha256Hex } from "./documentId";

export type { Sha256Hex };

/** Login interno derivado do CPF (veja DocumentId.loginId). */
export async function loginIdFromCpf(cpf: string, sha256Hex: Sha256Hex): Promise<string> {
  const document = DocumentId.parse(cpf, ["cpf"]);
  if (!document) throw new Error("CPF inválido");
  return document.loginId(sha256Hex);
}
