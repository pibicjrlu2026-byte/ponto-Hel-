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
