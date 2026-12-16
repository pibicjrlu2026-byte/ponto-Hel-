import type { Coordinates, ILocationResolverStrategy, LocationInput } from "./contracts.js";

export class CoordinateInputStrategy implements ILocationResolverStrategy {
  async resolve(input: LocationInput): Promise<Coordinates | null> {
    const c = input.coordinates;
    if (!c || !Number.isFinite(c.lat) || !Number.isFinite(c.lng) || Math.abs(c.lat) > 90 || Math.abs(c.lng) > 180) return null;
    return c;
  }
}

const OPEN_STREET_MAP = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br";
const TIMEOUT_MS = 4_000;

/** Endereço → posição, pelo OpenStreetMap ou pelo geocodificador configurado. Só o endereço sai daqui. */
export class ManualAddressGeocodingStrategy implements ILocationResolverStrategy {
  constructor(private readonly endpoint: string | undefined = process.env.GEOCODING_ENDPOINT || OPEN_STREET_MAP, private readonly fetcher: typeof fetch = fetch) {}
  async resolve(input: LocationInput): Promise<Coordinates | null> {
    if (!this.endpoint) return null;
    const address = [input.address.street, input.address.number, input.address.district, input.address.city, input.address.state, input.address.postalCode, "Brasil"].filter(Boolean).join(", ");
    const url = new URL(this.endpoint);
    url.searchParams.set("q", address);
    const response = await this.fetcher(url, { headers: { Accept: "application/json", "User-Agent": "mapa-de-pontos/1.0" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return null;
    const result: unknown = await response.json();
    const first = Array.isArray(result) ? result[0] : result;
    if (!first || typeof first !== "object") return null;
    const candidate = first as Record<string, unknown>;
    const lat = Number(candidate.lat ?? candidate.latitude);
    const lng = Number(candidate.lon ?? candidate.lng ?? candidate.longitude);
    return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
  }
}
