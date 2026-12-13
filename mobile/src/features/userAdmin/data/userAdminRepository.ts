import { apiRequest } from "@/shared/api/client";
import type { AdminUser, UserPatch } from "../domain/users";

const BASE = "/api/admin/training/publish";
const withId = (action: string, uid: string) => `${BASE}?action=${action}&id=${encodeURIComponent(uid)}`;

/** Administração de contas pela API (só admins). A senha nunca passa por aqui. */
export const userAdminRepository = {
  async list(): Promise<AdminUser[]> {
    return (await apiRequest<{ users: AdminUser[] }>(`${BASE}?action=users`, { auth: true })).users;
  },
  async update(uid: string, patch: UserPatch): Promise<string[]> {
    return (await apiRequest<{ changed: string[] }>(withId("user-update", uid), { method: "POST", auth: true, body: patch })).changed;
  },
  async changeTeamCode(code: string): Promise<void> {
    await apiRequest(`${BASE}?action=team-code`, { method: "POST", auth: true, body: { code } });
  },
};
