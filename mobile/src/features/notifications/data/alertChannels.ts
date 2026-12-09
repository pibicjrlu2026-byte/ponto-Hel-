import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { channelPlan } from "../domain/channels";

const RECEIVER_KEY = "ponto-helo.recebe-avisos";
const ALERT_VIBRATION_MS = [0, 400, 200, 400];

/** Este aparelho recebe alertas (contato de confiança ou equipe de um ponto). */
export async function receivesAlerts(): Promise<boolean> {
  return (await SecureStore.getItemAsync(RECEIVER_KEY).catch(() => null)) === "1";
}

/**
 * Cria e apaga os canais conforme quem usa o aparelho (issue #142): os antigos
 * ("Pedidos de ajuda") somem de todos; os neutros só onde chegam alertas.
 */
export async function syncAlertChannels(role?: string | null): Promise<void> {
  if (Platform.OS !== "android") return;
  const plan = channelPlan(role, await receivesAlerts());
  for (const id of plan.remove) await Notifications.deleteNotificationChannelAsync(id).catch(() => undefined);
  for (const c of plan.create) {
    await Notifications.setNotificationChannelAsync(c.id, {
      name: c.name,
      importance: Notifications.AndroidImportance.MAX,
      sound: c.sound,
      enableVibrate: true,
      vibrationPattern: ALERT_VIBRATION_MS,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
  }
}

/** Marca o aparelho como quem recebe alertas e cria os canais na hora. */
export async function markAlertReceiver(): Promise<void> {
  if (await receivesAlerts()) return;
  await SecureStore.setItemAsync(RECEIVER_KEY, "1").catch(() => undefined);
  await syncAlertChannels().catch(() => undefined);
}

/** Ao sair da conta ou excluí-la. */
export async function forgetAlertReceiver(): Promise<void> {
  await SecureStore.deleteItemAsync(RECEIVER_KEY).catch(() => undefined);
}
