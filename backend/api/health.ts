import { adminApp } from "../src/shared/firebase/adminApp.js";
import { json } from "../src/shared/http/response.js";

export function GET(): Response {
  return json({ ok: true, service: "ponto-helo-api", serverFeatures: adminApp() !== null, time: new Date().toISOString() });
}
