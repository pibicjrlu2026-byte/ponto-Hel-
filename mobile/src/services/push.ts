import * as Crypto from "expo-crypto";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { api } from "@/data/api";

const DEVICE_KEY = "ponto-helo.device-id";

/** ID estável deste aparelho; o token de push muda, o ID não. */
async function deviceId(): Promise<string> {
  const saved = await SecureStore.getItemAsync(DEVICE_KEY);
  if (saved) return saved;
  const id = Crypto.randomUUID();
  await SecureStore.setItemAsync(DEVICE_KEY, id);
  return id;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

/**
 * Pede permissão de notificação e registra o token FCM do aparelho na API.
 * Roda a cada login e abertura, porque o token muda ao reinstalar/atualizar.
 */
export async function registerForPush(): Promise<boolean> {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("alertas", {
        name: "Pedidos de ajuda",
        importance: Notifications.AndroidImportance.MAX,
        sound: "default",
        vibrationPattern: [0, 400, 200, 400],
      });
    }
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return false;
    const { data: token } = await Notifications.getDevicePushTokenAsync();
    await api.registerDevice({ deviceId: await deviceId(), platform: Platform.OS === "ios" ? "ios" : "android", token: String(token) });
    return true;
  } catch {
    return false; // sem google-services.json no build ou sem rede: o app segue sem push
  }
}

/** No logout: o aparelho para de receber alertas desta conta. */
export async function unregisterPush(): Promise<void> {
  const id = await SecureStore.getItemAsync(DEVICE_KEY);
  if (id) await api.unregisterDevice(id).catch(() => undefined);
}
