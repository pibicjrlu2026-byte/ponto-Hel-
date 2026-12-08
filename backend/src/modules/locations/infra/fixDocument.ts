import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import type { Fix } from "../fix.js";

export const toFixDocument = (fix: Fix) => ({ lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, recordedAt: Timestamp.fromMillis(fix.recordedAt) });

export const fromFixDocument = (data: DocumentData): Fix => ({
  lat: data.lat,
  lng: data.lng,
  accuracy: data.accuracy,
  recordedAt: (data.recordedAt as Timestamp).toMillis(),
});
