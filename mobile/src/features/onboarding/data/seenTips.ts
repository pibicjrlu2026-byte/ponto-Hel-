import * as SecureStore from "expo-secure-store";

/** Dicas mostradas uma vez só (tour do mapa, instalar o app web). */
export type TipId = "mapTour" | "installWebApp";

const key = (id: TipId) => `tips.v1.${id}`;

export const seenTips = {
  async seen(id: TipId): Promise<boolean> {
    return (await SecureStore.getItemAsync(key(id)).catch(() => null)) === "1";
  },
  async markSeen(id: TipId): Promise<void> {
    await SecureStore.setItemAsync(key(id), "1").catch(() => undefined);
  },
};
