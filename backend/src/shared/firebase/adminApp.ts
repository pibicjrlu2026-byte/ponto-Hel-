import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { serviceAccount } from "../config.js";

let app: App | null = null;

/** App do Firebase Admin, criado uma vez por instância; null sem conta de serviço. */
export function adminApp(): App | null {
  if (app) return app;
  const account = serviceAccount();
  if (!account) return null;
  app =
    getApps()[0] ??
    initializeApp({ credential: cert({ projectId: account.project_id, clientEmail: account.client_email, privateKey: account.private_key }) });
  return app;
}
