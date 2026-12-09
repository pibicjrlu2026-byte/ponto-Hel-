import { apiRequest } from "@/shared/api/client";
import { normalizeEmail } from "../domain/email";
import type { CodeSent, EmailVerifier, VerificationStatus } from "../domain/emailVerification";

const PATH = "/api/email-verification";

/** Confirmação do e-mail pela API (backend/api/me.ts, ação email-verification). */
export const apiEmailVerifier: EmailVerifier = {
  status: () => apiRequest<VerificationStatus>(PATH, { auth: true }),
  send: (email) => apiRequest<CodeSent>(PATH, { method: "POST", auth: true, body: { action: "send", email: normalizeEmail(email) } }),
  async confirm(code) {
    await apiRequest<unknown>(PATH, { method: "POST", auth: true, body: { action: "confirm", code: code.replace(/\s/g, "") } });
  },
};

/**
 * E-mail digitado no cadastro, só na memória: a tela de confirmação já abre com
 * ele, sem pedir de novo. Some quando o app fecha.
 */
let signupEmail: string | null = null;
export const signupEmailMemory = {
  set: (email: string | null) => {
    signupEmail = email;
  },
  get: () => signupEmail,
};
