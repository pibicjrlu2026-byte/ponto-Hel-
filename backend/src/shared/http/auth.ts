import { createRemoteJWKSet, jwtVerify } from "jose";
import { publicConfig } from "../config.js";
import { noteActor } from "../observability/requestAudit.js";
import { HttpError } from "./httpError.js";

const FIREBASE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const BEARER_PREFIX = "Bearer ";

/** authTimeMs: quando ela digitou a senha pela última vez (auth_time do token). */
export type AuthenticatedUser = { uid: string; token: string; email: string | null; authTimeMs: number };

/** Valida o ID token do Firebase Authentication e devolve o uid. */
export async function verifyIdToken(request: Request): Promise<AuthenticatedUser | null> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith(BEARER_PREFIX) ? header.slice(BEARER_PREFIX.length) : "";
  if (!token) return null;
  const { projectId } = publicConfig();
  try {
    const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ["RS256"],
    });
    if (typeof payload.sub !== "string" || !payload.sub) return null;
    const authTime = typeof payload.auth_time === "number" ? payload.auth_time * 1000 : 0;
    return { uid: payload.sub, token, email: typeof payload.email === "string" ? payload.email : null, authTimeMs: authTime };
  } catch {
    return null;
  }
}

export async function requireUser(request: Request): Promise<AuthenticatedUser> {
  const user = await verifyIdToken(request);
  if (!user) throw new HttpError(401, "Login necessário");
  noteActor(request, user.uid);
  return user;
}
