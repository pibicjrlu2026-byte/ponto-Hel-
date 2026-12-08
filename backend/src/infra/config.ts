/** Configuração vinda das variáveis de ambiente da Vercel. */
export function publicConfig() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const apiKey = process.env.FIREBASE_API_KEY;
  if (!projectId || !apiKey) throw new Error("FIREBASE_PROJECT_ID e FIREBASE_API_KEY não configurados");
  return { projectId, apiKey };
}

/** Conta de serviço (JSON em base64). Sem ela, só as rotas públicas funcionam. */
export function serviceAccount(): { project_id: string; client_email: string; private_key: string } | null {
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!b64) return null;
  return JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
}
