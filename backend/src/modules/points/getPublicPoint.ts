import type { Clock } from "../../shared/clock.js";
import { visibleOnMap, type PublicPoint } from "./point.js";
import type { PointsReader } from "./ports.js";

/** Um ponto visível no mapa pelo ID (QR code do selo, issue #70). */
export class GetPublicPoint {
  constructor(
    private readonly points: PointsReader,
    private readonly clock: Clock,
  ) {}

  async execute(id: string): Promise<PublicPoint | null> {
    const candidates = (await this.points.listApproved()).filter((p) => p.id === id);
    return visibleOnMap(candidates, this.clock.now())[0] ?? null;
  }
}
