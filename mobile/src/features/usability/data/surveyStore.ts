import * as SecureStore from "expo-secure-store";

const OPENS_KEY = "usability.opens";
const ANSWERED_KEY = "usability.answered";

/**
 * Só no aparelho: quantas vezes o mapa abriu e se a pessoa já respondeu (ou
 * dispensou) o questionário. Nada disso vai para o servidor.
 */
export const surveyStore = {
  async opens(): Promise<number> {
    return Number.parseInt((await SecureStore.getItemAsync(OPENS_KEY).catch(() => null)) ?? "0", 10) || 0;
  },
  async countUse(): Promise<void> {
    const next = (await surveyStore.opens()) + 1;
    await SecureStore.setItemAsync(OPENS_KEY, String(next)).catch(() => undefined);
  },
  async answered(): Promise<boolean> {
    return (await SecureStore.getItemAsync(ANSWERED_KEY).catch(() => null)) === "1";
  },
  async markAnswered(): Promise<void> {
    await SecureStore.setItemAsync(ANSWERED_KEY, "1").catch(() => undefined);
  },
};
