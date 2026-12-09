/** Versão do termo de consentimento aceito no cadastro (LGPD, issue #77). */
export const CONSENT_VERSION = "2026-12";

export type Role = "user" | "company";
/** emailVerified: só para estabelecimento (issue #181); vem de users/{uid}.emailVerifiedAt, gravado pela API. */
export type Profile = { name: string; role: Role; emailVerified?: boolean };
export type AuthUser = { uid: string };

/** users/{uid} (espelha firebase/firestore.rules). O papel é gravado uma única vez. */
export type UserDoc = { name: string; role: Role; consentVersion: string; consentAt: Date; createdAt: Date; emailVerifiedAt?: Date };
