import type { ApprovedPoint } from "./point.js";

export interface PointsReader {
  listApproved(): Promise<ApprovedPoint[]>;
}
