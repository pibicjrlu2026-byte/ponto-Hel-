import type { TourProfile } from "../domain/tour";
import * as SecureStore from "expo-secure-store";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { getFirebase } from "@/shared/firebase/client";

const deviceKey = (mode: TourProfile) => `tour.device.${mode}`;

/** Versão do tour vista no aparelho (primeiro acesso, antes de ter conta). */
export const deviceTour = {
  async get(mode: TourProfile): Promise<string | null> {
    return SecureStore.getItemAsync(deviceKey(mode)).catch(() => null);
  },
  async set(mode: TourProfile, version: string): Promise<void> {
    await SecureStore.setItemAsync(deviceKey(mode), version).catch(() => undefined);
  },
};

/** Versão do tour vista pela conta (users/{uid}.tourSeen): vale em qualquer aparelho. */
export const accountTour = {
  async get(uid: string): Promise<string | null> {
    const snap = await getDoc(doc(getFirebase().db, "users", uid));
    const v = snap.exists() ? (snap.get("tourSeen") as unknown) : null;
    return typeof v === "string" ? v : null;
  },
  async set(uid: string, version: string): Promise<void> {
    await updateDoc(doc(getFirebase().db, "users", uid), { tourSeen: version });
  },
};
