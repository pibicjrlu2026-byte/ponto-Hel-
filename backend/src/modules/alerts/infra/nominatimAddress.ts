import type { AddressLookup, Place } from "../cancellation.js";

const DEFAULT_ENDPOINT = "https://nominatim.openstreetmap.org/reverse";
const TIMEOUT_MS = 4_000;

/**
 * Endereço pelo OpenStreetMap. Só sai a posição arredondada a ~11 m, sem nada que
 * diga de quem é ou por que foi consultada.
 */
export class NominatimAddress implements AddressLookup {
  constructor(
    private readonly endpoint = process.env.REVERSE_GEOCODING_ENDPOINT || DEFAULT_ENDPOINT,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async addressOf({ lat, lng }: Place): Promise<string | null> {
    const url = new URL(this.endpoint);
    url.search = new URLSearchParams({ format: "jsonv2", lat: lat.toFixed(4), lon: lng.toFixed(4), "accept-language": "pt-BR" }).toString();
    const response = await this.fetcher(url, { headers: { Accept: "application/json", "User-Agent": "mapa-de-pontos/1.0" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return null;
    const body = (await response.json()) as { display_name?: unknown } | null;
    return typeof body?.display_name === "string" ? body.display_name.slice(0, 300) : null;
  }
}
