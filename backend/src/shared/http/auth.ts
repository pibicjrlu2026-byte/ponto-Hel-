import { createRemoteJWKSet, jwtVerify } from "jose";
import { publicConfig } from "../config.js";
import { HttpError } from "./httpError.js";

const FIREBASE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const BEARER_PREFIX = "Bearer ";

export type AuthenticatedUser = { uid: string; token: string };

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
    return typeof payload.sub === "string" && payload.sub ? { uid: payload.sub, token } : null;
  } catch {
    return null;
  }
}

export async function requireUser(request: Request): Promise<AuthenticatedUser> {
  const user = await verifyIdToken(request);
  if (!user) throw new HttpError(401, "Login necessário");
  return user;
}
