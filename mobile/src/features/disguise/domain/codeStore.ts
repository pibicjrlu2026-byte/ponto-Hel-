/** Resultado de conferir um código: errar pode pedir espera (waitMs). */
export type CodeCheck = { ok: true } | { ok: false; waitMs: number };

/** Onde ficam os códigos do disfarce (no app, o armazenamento seguro do aparelho). */
export interface DisguiseCodeStore {
  isConfigured(): Promise<boolean>;
  /** Salva o código principal. Recusa (SameCodeError) se for igual ao de coação. */
  save(code: string): Promise<void>;
  /** Confere o código e aplica a espera depois de erros seguidos. */
  check(code: string): Promise<CodeCheck>;
  hasDuress(): Promise<boolean>;
  /** Salva o código de coação (issue #141). Recusa (SameCodeError) se for igual ao principal. */
  saveDuress(code: string): Promise<void>;
  clearDuress(): Promise<void>;
  /** Esqueceu o código: apaga tudo para criar outro depois de entrar na conta (issue #144). */
  reset(): Promise<void>;
}

/** O código novo é igual ao outro (principal × coação). */
export class SameCodeError extends Error {
  constructor() {
    super("same_code");
    this.name = "SameCodeError";
  }
}
