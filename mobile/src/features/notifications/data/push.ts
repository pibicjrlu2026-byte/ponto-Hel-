import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { randomId } from "@/shared/crypto";
import { registerDevice, unregisterDevice } from "./devicesApi";
import { playsSound } from "./notificationRoutes";
import { withSystemDialog } from "@/shared/system/systemDialog";

const DEVICE_KEY = "ponto-helo.device-id";
/** IDs iguais aos do servidor (backend/src/modules/devices/infra/fcmPushSender.ts). */
const ALERT_CHANNEL = "alertas";
/** Canal só com vibração para o estabelecimento. O Android não muda o som de um canal já criado, por isso o ID novo. */
const POINT_ALERT_CHANNEL = "alertas-ponto";
const ALERT_VIBRATION_MS = [0, 400, 200, 400];

/** ID estável deste aparelho; o token de push muda, o ID não. */
async function deviceId(): Promise<string> {
  const saved = await SecureStore.getItemAsync(DEVICE_KEY);
  if (saved) return saved;
  const id = randomId();
  await SecureStore.setItemAsync(DEVICE_KEY, id);
  return id;
}

Notifications.setNotificationHandler({
  handleNotification: async (n) => ({
    shouldPlaySound: playsSound(n.request.content.data),
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Nomes neutros: aparecem em Configurações > Apps > Notificações (issue #139). */
async function ensureAlertChannels() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync(ALERT_CHANNEL, {
    name: "Avisos",
    importance: Notifications.AndroidImportance.MAX,
    sound: "default",
    vibrationPattern: ALERT_VIBRATION_MS,
  });
  await Notifications.setNotificationChannelAsync(POINT_ALERT_CHANNEL, {
    name: "Avisos que só vibram",
    description: "Só vibra, sem som.",
    importance: Notifications.AndroidImportance.MAX,
    sound: null,
    enableVibrate: true,
    vibrationPattern: ALERT_VIBRATION_MS,
  });
}

/**
 * Pede permissão de notificação e registra o token FCM do aparelho na API.
 * Roda a cada login e abertura, porque o token muda ao reinstalar/atualizar.
 */
export async function registerForPush(): Promise<boolean> {
  try {
    await ensureAlertChannels();
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await withSystemDialog(() => Notifications.requestPermissionsAsync());
    if (!perm.granted) return false;
    const { data: token } = await Notifications.getDevicePushTokenAsync();
    await registerDevice({ deviceId: await deviceId(), platform: Platform.OS === "ios" ? "ios" : "android", token: String(token) });
    return true;
  } catch {
    // Sem google-services.json no build ou sem rede: o app segue sem push.
    return false;
  }
}

/** No logout: o aparelho para de receber alertas desta conta. */
export async function unregisterPush(): Promise<void> {
  const id = await SecureStore.getItemAsync(DEVICE_KEY);
  if (id) await unregisterDevice(id).catch(() => undefined);
}
