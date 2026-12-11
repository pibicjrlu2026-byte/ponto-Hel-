export type PublicConfig = { projectId: string; apiKey: string };
export type ServiceAccount = { project_id: string; client_email: string; private_key: string };

export function publicConfig(): PublicConfig {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const apiKey = process.env.FIREBASE_API_KEY;
  if (!projectId || !apiKey) throw new Error("FIREBASE_PROJECT_ID e FIREBASE_API_KEY não configurados");
  return { projectId, apiKey };
}

/** JSON da conta de serviço em base64. Sem ela, só as rotas públicas funcionam. */
export function serviceAccount(): ServiceAccount | null {
  const encoded = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!encoded) return null;
  return JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
}

/**
 * Página do link de redefinição de senha (issue #154). PASSWORD_RESET_URL deixa
 * usar um domínio neutro apontado para este mesmo deploy; sem ela, usa o
 * domínio de produção da Vercel. null fora da Vercel sem configuração.
 */
/** Onde baixar o app, citado no convite do comércio. APP_DOWNLOAD_URL troca o link. */
export function appDownloadUrl(env: NodeJS.ProcessEnv = process.env): string {
  return env.APP_DOWNLOAD_URL || "https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/download/apk-latest/ponto-helo.apk";
}

export function passwordResetPageUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.PASSWORD_RESET_URL) return env.PASSWORD_RESET_URL;
  return env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}/redefinir.html` : null;
}
