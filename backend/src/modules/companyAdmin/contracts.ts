import type { ScheduleGroup } from "../points/point.js";

export type Coordinates = { lat: number; lng: number };
export type CompanyAddress = { postalCode: string; street: string; number: string; district: string; city: string; state: string };
export type LocationInput = { address: CompanyAddress; coordinates?: Coordinates };
export type CreateRemoteCompanyDTO = {
  ownerUid: string;
  name: string;
  cnpj?: string;
  activity: string;
  address: CompanyAddress;
  phone: string;
  hours: string;
  schedule?: ScheduleGroup[];
  employeeCountRange?: "1" | "2a5" | "6mais";
  coordinates?: Coordinates;
};
export type CompanySummaryDTO = { id: string; name: string; cnpj: string | null; activity: string; address: string; phone: string; hours: string; lat: number; lng: number; status: "pending" | "liberado" | "bloqueado"; createdAt: string | null };
export type PaginatedResponse<T> = { items: T[]; page: number; limit: number; total: number; pages: number; counts?: { all: number; pending: number; liberado: number; bloqueado: number } };
export interface ICompanyRepository {
  list(input: { page: number; limit: number; status?: string }): Promise<PaginatedResponse<CompanySummaryDTO>>;
  create(input: CreateRemoteCompanyDTO & { resolvedAddress: string; coordinates: Coordinates }): Promise<"owner_missing" | "cnpj_locked" | void>;
}
export interface ILocationResolverStrategy { resolve(input: LocationInput): Promise<Coordinates | null> }
