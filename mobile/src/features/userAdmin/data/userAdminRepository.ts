import { apiRequest } from "@/shared/api/client";
import * as Crypto from "expo-crypto";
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
  redeemedBy: string | null;
  redeemedByName: string | null;
  shareCode?: string | null;
};
export type PaginatedCodes = { items: AccessCodeRecord[]; page: number; limit: number; total: number; pages: number };
export type PaginatedUsers = { items: AdminUser[]; page: number; limit: number; total: number; pages: number };

/** Administração de contas pela API (só admins). A senha nunca passa por aqui. */
export const userAdminRepository = {
  async list(page = 1, limit = 5): Promise<PaginatedUsers | AdminUser[]> {
    return apiRequest<PaginatedUsers>(`${BASE}?action=users&page=${page}&limit=${limit}`, { auth: true });
  },
  async update(uid: string, patch: UserPatch): Promise<string[]> {
    return (await apiRequest<{ changed: string[] }>(withId("user-update", uid), { method: "POST", auth: true, body: patch })).changed;
  },
  async issueResearcherCode(idempotencyKey = Crypto.randomUUID()): Promise<{ id: string; code: string; expiresAt: string }> {
    return apiRequest<{ id: string; code: string; expiresAt: string }>(`${BASE}?action=researcher-code-issue`, { method: "POST", auth: true, body: {}, idempotencyKey });
  },
  async issueAdminInvite(cpf: string, idempotencyKey = Crypto.randomUUID()): Promise<{ id: string; code: string; expiresAt: string }> {
    return apiRequest<{ id: string; code: string; expiresAt: string }>(`${BASE}?action=admin-invite-issue`, { method: "POST", auth: true, body: { cpf }, idempotencyKey });
  },
  async accessCodes(page = 1, limit = 5): Promise<PaginatedCodes | AccessCodeRecord[]> {
    return apiRequest<PaginatedCodes>(`${BASE}?action=access-codes&page=${page}&limit=${limit}`, { auth: true });
  },
  async revokeAccessCode(type: AccessCodeType, id: string): Promise<void> {
    await apiRequest(`${BASE}?action=access-code-revoke`, { method: "POST", auth: true, body: { type, id } });
  },
};
