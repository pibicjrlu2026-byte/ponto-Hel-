import type { Coords } from "../domain/geo.js";
import { nearest, type PublicPoint } from "../domain/points.js";
import type { PointsReader } from "../domain/ports.js";

export class ListPublicPoints {
  constructor(private readonly points: PointsReader) {}

  async execute(from: Coords | null, radiusKm: number | null, limit: number): Promise<PublicPoint[]> {
    return nearest(await this.points.listApproved(), from, radiusKm, limit);
  }
}
