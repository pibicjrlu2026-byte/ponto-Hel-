import type { Clock } from "../../shared/clock.js";
import type { Coords } from "../../shared/geo.js";
import { nearest, visibleOnMap, type PublicPoint } from "./point.js";
import type { PointsReader } from "./ports.js";

export type ListPublicPointsQuery = { from: Coords | null; radiusKm: number | null; limit: number };

export class ListPublicPoints {
  constructor(
    private readonly points: PointsReader,
    private readonly clock: Clock,
  ) {}

  async execute({ from, radiusKm, limit }: ListPublicPointsQuery): Promise<PublicPoint[]> {
    return nearest(visibleOnMap(await this.points.listApproved(), this.clock.now()), from, radiusKm, limit);
  }
}
