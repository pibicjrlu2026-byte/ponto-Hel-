import { apiRequest } from "@/shared/api/client";
import type { AdminUser, UserPatch } from "../domain/users";

const BASE = "/api/admin/training/publish";
const withId = (action: string, uid: string) => `${BASE}?action=${action}&id=${encodeURIComponent(uid)}`;
export type AccessCodeType = "researcher" | "admin";
export type AccessCodeState = "issued" | "redeemed" | "revoked" | "expired";
export type AccessCodeRecord = {
  id: string;
  type: AccessCodeType;
  state: AccessCodeState;
  createdAt: string;
  expiresAt: string;
  redeemedAt: string | null;
};

/** Administração de contas pela API (só admins). A senha nunca passa por aqui. */
export const userAdminRepository = {
  async list(): Promise<AdminUser[]> {
    return (await apiRequest<{ users: AdminUser[] }>(`${BASE}?action=users`, { auth: true })).users;
  },
  async update(uid: string, patch: UserPatch): Promise<string[]> {
    return (await apiRequest<{ changed: string[] }>(withId("user-update", uid), { method: "POST", auth: true, body: patch })).changed;
  },
  async issueResearcherCode(): Promise<{ id: string; code: string; expiresAt: string }> {
    return apiRequest<{ id: string; code: string; expiresAt: string }>(`${BASE}?action=researcher-code-issue`, { method: "POST", auth: true, body: {} });
  },
  async issueAdminInvite(cpf: string): Promise<{ id: string; code: string; expiresAt: string }> {
    return apiRequest<{ id: string; code: string; expiresAt: string }>(`${BASE}?action=admin-invite-issue`, { method: "POST", auth: true, body: { cpf } });
  },
  async accessCodes(): Promise<AccessCodeRecord[]> {
    return (await apiRequest<{ codes: AccessCodeRecord[] }>(`${BASE}?action=access-codes`, { auth: true })).codes;
  },
  async revokeAccessCode(type: AccessCodeType, id: string): Promise<void> {
    await apiRequest(`${BASE}?action=access-code-revoke`, { method: "POST", auth: true, body: { type, id } });
  },
};
