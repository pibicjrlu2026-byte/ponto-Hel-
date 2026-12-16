import { apiRequest } from "@/shared/api/client";
import * as Crypto from "expo-crypto";
import type { AdminUser, UserFilter, UserPatch } from "../domain/users";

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
  revokedAt?: string | null;
  /** O código em si, só enquanto está disponível. */
  shareCode?: string | null;
};
export type PaginatedCodes = { items: AccessCodeRecord[]; page: number; limit: number; total: number; pages: number };
export type PaginatedUsers = { items: AdminUser[]; page: number; limit: number; total: number; pages: number; counts: Record<UserFilter, number> };
export type UserQuery = { page: number; role: AdminUser["role"]; filter?: UserFilter; search?: string };

/** CPF vem mascarado do servidor ("•••.456.789-••"); null se a conta antiga ainda não entrou de novo. */
export type AccountDocument = { kind: "cpf" | "cnpj" | null; document: string | null };

/** Administração de contas pela API (só admins). Senha escolhida pela pessoa nunca passa por aqui. */
export const userAdminRepository = {
  /** Busca e filtro no servidor, sobre todas as contas. */
  async list({ page, role, filter, search }: UserQuery): Promise<PaginatedUsers> {
    const params = new URLSearchParams({ action: "users", page: String(page), limit: "5", role, ...(filter ? { filter } : {}), ...(search ? { search } : {}) });
    return apiRequest<PaginatedUsers>(`${BASE}?${params}`, { auth: true });
  },
  async document(uid: string): Promise<AccountDocument> {
    return apiRequest<AccountDocument>(withId("login-document", uid), { auth: true });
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
  async accessCodes({ page, type, used }: { page: number; type: AccessCodeType; used: boolean }): Promise<PaginatedCodes> {
    return apiRequest<PaginatedCodes>(`${BASE}?action=access-codes&page=${page}&limit=5&type=${type}&used=${used}`, { auth: true });
  },
  async revokeAccessCode(type: AccessCodeType, id: string): Promise<void> {
    await apiRequest(`${BASE}?action=access-code-revoke`, { method: "POST", auth: true, body: { type, id } });
  },
};
