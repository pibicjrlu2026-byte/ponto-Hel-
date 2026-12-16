import { parseSchedule } from "../points/point.js";
import type { CompanyAddress, CreateRemoteCompanyDTO, ICompanyRepository, ILocationResolverStrategy, LocationInput, PaginatedResponse, CompanySummaryDTO } from "./contracts.js";
import { isValidCnpj } from "../authentication/documentId.js";

export class CompanyAdminError extends Error { constructor(readonly reason: "invalid" | "location_required" | "owner_missing" | "cnpj_locked") { super(reason); } }
const text = (v: unknown, max: number, required = false): string | null => typeof v === "string" && v.trim().length <= max && (!required || Boolean(v.trim())) ? v.trim() : null;
const pageValue = (v: unknown, fallback: number, max: number) => Number.isInteger(v) && Number(v) >= 1 ? Math.min(Number(v), max) : fallback;

export class ListCompanies {
  constructor(private readonly repository: ICompanyRepository) {}
  execute(input: { page?: unknown; limit?: unknown; status?: unknown }): Promise<PaginatedResponse<CompanySummaryDTO>> {
    const page = pageValue(input.page, 1, 100_000);
    const limit = pageValue(input.limit, 20, 100);
    const status = input.status === "pending" || input.status === "liberado" || input.status === "bloqueado" ? input.status : undefined;
    return this.repository.list({ page, limit, status });
  }
}

/** Resolve um endereço informado manualmente, compartilhado pelo cadastro remoto e pela coleta. */
export class ResolveLocation {
  constructor(private readonly resolvers: readonly ILocationResolverStrategy[]) {}

  async execute(raw: unknown): Promise<{ lat: number; lng: number } | null> {
    if (!raw || typeof raw !== "object") return null;
    const value = raw as Record<string, unknown>;
    const rawAddress = value.address && typeof value.address === "object" ? value.address as Record<string, unknown> : value;
    const address: CompanyAddress = {
      postalCode: text(rawAddress.postalCode, 9) ?? "",
      street: text(rawAddress.street, 120) ?? "",
      number: text(rawAddress.number, 20) ?? "",
      district: text(rawAddress.district, 80) ?? "",
      city: text(rawAddress.city, 80) ?? "",
      state: text(rawAddress.state, 2)?.toUpperCase() ?? "",
    };
    const coords = value.coordinates && typeof value.coordinates === "object" ? value.coordinates as Record<string, unknown> : null;
    const input: LocationInput = {
      address,
      ...(coords ? { coordinates: { lat: Number(coords.lat), lng: Number(coords.lng) } } : {}),
    };
    for (const resolver of this.resolvers) {
      try {
        const resolved = await resolver.resolve(input);
        if (resolved) return resolved;
      } catch {
        // A geocoder is optional; another strategy or the address-only flow may continue.
      }
    }
    return null;
  }
}

export class CreateRemoteCompany {
  constructor(private readonly repository: ICompanyRepository, private readonly resolvers: readonly ILocationResolverStrategy[]) {}
  async execute(raw: unknown): Promise<void> {
    if (!raw || typeof raw !== "object") throw new CompanyAdminError("invalid");
    const value = raw as Record<string, unknown>;
    const address = value.address && typeof value.address === "object" ? value.address as Record<string, unknown> : {};
    const dto: CreateRemoteCompanyDTO = {
      ownerUid: text(value.ownerUid, 128, true) ?? "",
      name: text(value.name, 100, true) ?? "",
      ...(typeof value.cnpj === "string" && value.cnpj.trim() ? { cnpj: value.cnpj.trim().replace(/\D/g, "") } : {}),
      activity: text(value.activity, 100) ?? "",
      address: { postalCode: text(address.postalCode, 9) ?? "", street: text(address.street, 120, true) ?? "", number: text(address.number, 20, true) ?? "", district: text(address.district, 80, true) ?? "", city: text(address.city, 80, true) ?? "", state: text(address.state, 2, true)?.toUpperCase() ?? "" },
      phone: text(value.phone, 24) ?? "",
      hours: text(value.hours, 120) ?? "",
      ...(parseSchedule(value.schedule) ? { schedule: parseSchedule(value.schedule)! } : {}),
      ...(value.employeeCountRange === "1" || value.employeeCountRange === "2a5" || value.employeeCountRange === "6mais" ? { employeeCountRange: value.employeeCountRange } : {}),
      ...(value.coordinates && typeof value.coordinates === "object" ? { coordinates: { lat: Number((value.coordinates as Record<string, unknown>).lat), lng: Number((value.coordinates as Record<string, unknown>).lng) } } : {}),
    };
    if (!dto.ownerUid || !dto.name || !dto.address.street || !dto.address.number || !dto.address.district || !dto.address.city || !/^[A-Z]{2}$/.test(dto.address.state) || (dto.cnpj && !isValidCnpj(dto.cnpj))) throw new CompanyAdminError("invalid");
    let coordinates = null;
    for (const resolver of this.resolvers) {
      try { coordinates = await resolver.resolve(dto); } catch { coordinates = null; }
      if (coordinates) break;
    }
    if (!coordinates) throw new CompanyAdminError("location_required");
    const a = dto.address;
    const resolvedAddress = [a.street, a.number, a.district, a.city, a.state, a.postalCode].filter(Boolean).join(", ");
    const result = await this.repository.create({ ...dto, resolvedAddress, coordinates });
    if (result) throw new CompanyAdminError(result);
  }
}
