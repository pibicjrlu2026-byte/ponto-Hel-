/**
 * O que o servidor usa do Firebase Auth, pela API REST do Identity Toolkit.
 *
 * Não use `firebase-admin/auth`: ele carrega o `jwks-rsa`, que faz require() do
 * `jose` (só ESM) e derruba todas as funções na Vercel ao iniciar
 * (ERR_REQUIRE_ESM). Localmente e no CI o Node aceita, então os testes não pegam.
 * O teste `noAdminAuthImport` garante que ninguém volte a importar.
 */
export interface AdminAuth {
  createUser(email: string, password: string): Promise<{ uid: string }>;
  deleteUser(uid: string): Promise<void>;
  getUserByEmail(email: string): Promise<{ uid: string }>;
  updateUser(uid: string, props: { password: string }): Promise<unknown>;
  revokeRefreshTokens(uid: string): Promise<void>;
  setDisabled(uid: string, disabled: boolean): Promise<void>;
  lookupMany(uids: string[]): Promise<LoginInfo[]>;
}

/** Dados de login que a administração vê (sem e-mail interno nem documento). */
export type LoginInfo = { uid: string; disabled: boolean; createdAtMs: number | null; lastLoginMs: number | null };

/** Quem fornece o token de acesso da conta de serviço (a credencial do app Admin). */
export type AccessTokenSource = { getAccessToken(): Promise<{ access_token: string }> };

type Fetch = typeof fetch;

/** Erro com o mesmo `code` que o Admin SDK usava (ex.: auth/user-not-found). */
export class AdminAuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const CODES: Record<string, string> = {
  USER_NOT_FOUND: "auth/user-not-found",
  EMAIL_NOT_FOUND: "auth/user-not-found",
  INVALID_PASSWORD: "auth/invalid-password",
  WEAK_PASSWORD: "auth/invalid-password",
  EMAIL_EXISTS: "auth/email-already-exists",
};

export class RestAdminAuth implements AdminAuth {
  private readonly base: string;

  constructor(
    projectId: string,
    private readonly credential: AccessTokenSource,
    private readonly fetchImpl: Fetch = fetch,
  ) {
    this.base = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}`;
  }

  private async call(path: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
    const { access_token } = await this.credential.getAccessToken();
    const res = await this.fetchImpl(`${this.base}/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const raw = String((json.error as { message?: unknown } | undefined)?.message ?? res.status);
      const key = raw.split(/[ :]/)[0] ?? "";
      throw new AdminAuthError(CODES[key] ?? "auth/internal-error", `Firebase Auth: ${raw}`);
    }
    return json;
  }

  async createUser(email: string, password: string): Promise<{ uid: string }> {
    const json = await this.call("accounts", { email, password });
    if (typeof json.localId !== "string") throw new AdminAuthError("auth/internal-error", "Firebase Auth: resposta sem localId");
    return { uid: json.localId };
  }

  async deleteUser(uid: string): Promise<void> {
    await this.call("accounts:delete", { localId: uid });
  }

  async getUserByEmail(email: string): Promise<{ uid: string }> {
    const json = await this.call("accounts:lookup", { email: [email] });
    const users = (json.users as { localId?: string }[] | undefined) ?? [];
    const uid = users[0]?.localId;
    if (!uid) throw new AdminAuthError("auth/user-not-found", "Firebase Auth: USER_NOT_FOUND");
    return { uid };
  }

  async updateUser(uid: string, props: { password: string }): Promise<unknown> {
    return this.call("accounts:update", { localId: uid, password: props.password });
  }

  /** Liga ou desliga o login da conta (conta desativada não entra). */
  async setDisabled(uid: string, disabled: boolean): Promise<void> {
    await this.call("accounts:update", { localId: uid, disableUser: disabled });
  }

  /** Data de criação, último acesso e se está desativada, de até 100 contas por vez. */
  async lookupMany(uids: string[]): Promise<LoginInfo[]> {
    const out: LoginInfo[] = [];
    for (let i = 0; i < uids.length; i += 100) {
      const json = await this.call("accounts:lookup", { localId: uids.slice(i, i + 100) });
      for (const u of (json.users as Record<string, unknown>[] | undefined) ?? []) {
        const n = (v: unknown) => (typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);
        out.push({ uid: String(u.localId), disabled: u.disabled === true, createdAtMs: n(u.createdAt), lastLoginMs: n(u.lastLoginAt) });
      }
    }
    return out;
  }

  /** Invalida as sessões abertas: tokens emitidos antes de agora deixam de valer. */
  async revokeRefreshTokens(uid: string): Promise<void> {
    await this.call("accounts:update", { localId: uid, validSince: String(Math.floor(Date.now() / 1000)) });
  }
}
