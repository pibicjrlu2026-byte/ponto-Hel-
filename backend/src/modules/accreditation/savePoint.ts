import type { Clock } from "../../shared/clock.js";
import { AccreditationRejectedError } from "./accreditationError.js";
import { parsePointData } from "./pointEdit.js";
import type { AddressLocator, PointEditRepository, SaveOutcome } from "./ports.js";

/**
 * O ponto salva os próprios dados. Novo ou em análise: grava. Bloqueado: grava e
 * volta para a análise. Aprovado: vira pedido de revisão, sem mexer no mapa.
 */
export class SavePoint {
  constructor(
    private readonly points: Pick<PointEditRepository, "saveOwn">,
    private readonly clock: Clock,
    private readonly territory: string,
    private readonly locator: AddressLocator | null = null,
  ) {}

  async execute(uid: string, body: unknown): Promise<{ outcome: SaveOutcome }> {
    const data = parsePointData(body);
    if (!data) throw new AccreditationRejectedError("invalid_point");
    // Sem o botão de localização, a posição vem do endereço, quando dá para achar.
    const place = data.lat === null && data.address ? await this.locator?.execute({ address: { street: data.address } }).catch(() => null) : null;
    const outcome = await this.points.saveOwn(uid, { ...data, ...(place ?? {}) }, this.clock.now(), this.territory);
    if (!outcome) throw new AccreditationRejectedError("not_company");
    return { outcome };
  }
}
