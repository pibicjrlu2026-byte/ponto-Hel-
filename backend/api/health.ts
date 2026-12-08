import { adminApp } from "../src/infra/firebaseAdmin.js";
import { json } from "../src/http/response.js";

export function GET(): Response {
  return json({ ok: true, service: "ponto-helo-api", serverFeatures: adminApp() !== null, time: new Date().toISOString() });
}
