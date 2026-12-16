import type { PointTraining } from "../training/status.js";
import type { VisitStatus } from "./stage.js";

/** Registro de mappedShops/{id} como o servidor precisa. */
export type MappedShopRecord = {
  id: string;
  createdBy: string;
  shopName: string | null;
  neighborhood: string | null;
  status: VisitStatus;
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
  /** Mais recentes primeiro, até `limit`. */
  shops(limit: number): Promise<MappedShopRecord[]>;
  accountState(uid: string): Promise<AccountState>;
}
