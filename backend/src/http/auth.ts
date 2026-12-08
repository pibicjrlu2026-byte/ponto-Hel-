import { createRemoteJWKSet, jwtVerify } from "jose";
import { publicConfig } from "../infra/config.js";

const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

/** Valida o ID token do Firebase Authentication e devolve o uid. */
export async function verifyIdToken(request: Request): Promise<{ uid: string; token: string } | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const { projectId } = publicConfig();
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: `https://securetoken.google.com/${projectId}`, audience: projectId, algorithms: ["RS256"] });
    return typeof payload.sub === "string" && payload.sub ? { uid: payload.sub, token } : null;
  } catch {
    return null;
  }
}
