import type { DecideResult } from "./decidePoint.js";

export const decideResultJson = ({ record, notified }: DecideResult) => ({ ...record, at: new Date(record.at).toISOString(), notified });
