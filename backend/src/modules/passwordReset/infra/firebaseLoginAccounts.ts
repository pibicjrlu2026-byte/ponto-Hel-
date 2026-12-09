import type { Auth } from "firebase-admin/auth";
import type { LoginAccounts } from "../ports.js";

export type AdminAuth = Pick<Auth, "getUserByEmail" | "updateUser" | "revokeRefreshTokens">;

const isNotFound = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: unknown }).code === "auth/user-not-found";

export class FirebaseLoginAccounts implements LoginAccounts {
  constructor(private readonly auth: AdminAuth) {}

  async uidForLogin(loginId: string): Promise<string | null> {
    try {
      return (await this.auth.getUserByEmail(loginId)).uid;
    } catch (e) {
      if (isNotFound(e)) return null;
      throw e;
    }
  }

  async setPassword(uid: string, password: string): Promise<void> {
    await this.auth.updateUser(uid, { password });
  }

  async revokeSessions(uid: string): Promise<void> {
    await this.auth.revokeRefreshTokens(uid);
  }
}
