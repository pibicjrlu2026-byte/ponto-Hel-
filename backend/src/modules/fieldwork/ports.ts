import type { PointTraining } from "../training/status.js";
import type { VisitStatus } from "./stage.js";

/** Registro de mappedShops/{id} como o servidor precisa. */
export type MappedShopRecord = {
  id: string;
  createdBy: string;
  shopName: string | null;
  neighborhood: string | null;
  shopEmail: string | null;
  status: VisitStatus;
  inviteCode: string | null;
  inviteEmailSentAt: number | null;
  pointUid: string | null;
  createdAt: number;
};

export type AccountState = {
  emailVerified: boolean;
  point: { status: string; training: PointTraining | null } | null;
};

export interface FieldworkStore {
  /** Pesquisadora liberada (researchers/{uid}) ou admin. */
  isFieldTeam(uid: string): Promise<boolean>;
  isAdmin(uid: string): Promise<boolean>;
  shop(id: string): Promise<MappedShopRecord | null>;
  /** Mais recentes primeiro, até `limit`. */
  shops(limit: number): Promise<MappedShopRecord[]>;
  accountState(uid: string): Promise<AccountState>;
  /** Cria shopInvites/{code}; false se o código já existe. */
  createInvite(code: string, shop: MappedShopRecord, by: string, expiresAtMs: number): Promise<boolean>;
  /** Existe, não venceu e ninguém usou. */
  inviteUsable(code: string, now: number): Promise<boolean>;
  markInviteSent(shopId: string, code: string, sentAtMs: number): Promise<void>;
}
