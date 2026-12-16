import type { CompanyAddress, ICompanyRepository, ILocationResolverStrategy, LocationInput, PaginatedResponse, CompanySummaryDTO } from "./contracts.js";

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
      street: text(rawAddress.street, 160) ?? "",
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
