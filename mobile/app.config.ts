import { existsSync } from "node:fs";
import type { ConfigContext, ExpoConfig } from "expo/config";

// Google Maps só entra no build quando há chave; sem ela, o mapa usa OpenStreetMap.
const googleMapsKey = process.env.GOOGLE_MAPS_ANDROID_KEY?.trim() || "";
// Arquivo do Firebase para o push (FCM). O workflow cria a partir do secret GOOGLE_SERVICES_JSON.
const googleServicesFile = process.env.GOOGLE_SERVICES_FILE || "./google-services.json";
const hasGoogleServices = existsSync(googleServicesFile);

// Metadados de transparência: o workflow informa versão, commit e execução que
// geraram o APK. Aparecem em Minha conta > Sobre e transparência.
const REPO = "https://github.com/pibicjrlu2026-byte/ponto-Hel-";
const version = process.env.APP_VERSION?.trim() || "0.2.0";
const versionCode = Number.parseInt(process.env.VERSION_CODE ?? "", 10) || 1;
const build = {
  version,
  versionCode,
  commit: process.env.GIT_COMMIT?.trim() || "local",
  builtAt: process.env.BUILD_DATE?.trim() || "local",
  runUrl: process.env.BUILD_RUN_URL?.trim() || "",
  source: REPO,
  releases: `${REPO}/releases`,
  signing: "Chave de debug do React Native (APK de teste, não é da Play Store)",
};

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Ponto Helô",
  slug: "ponto-helo",
  scheme: "pontohelo",
  version,
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  extra: { mapProvider: googleMapsKey ? "google" : "osm", build },
  android: {
    ...(hasGoogleServices ? { googleServicesFile } : {}),
    // Provisório: confirmar o identificador definitivo antes do primeiro APK distribuído.
    package: "io.github.pibicjrlu2026byte.pontohelo",
    versionCode,
    // Sem backup automático: tokens, sessão e código do disfarce não saem do aparelho.
    allowBackup: false,
    adaptiveIcon: {
      backgroundColor: "#FFFFFF",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    // Localização só com o app aberto (inclusive o trajeto após um alerta), notificações de alerta
    // e vibração (aviso discreto de aproximação no app do estabelecimento, issue #107).
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "POST_NOTIFICATIONS", "VIBRATE"],
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.CAMERA",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      // Vêm com o expo-screen-capture, mas só usamos o bloqueio de print (issue #140), não a detecção.
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.DETECT_SCREEN_CAPTURE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.ACCESS_BACKGROUND_LOCATION",
      "android.permission.READ_CONTACTS",
      "android.permission.READ_PHONE_STATE",
      // Não usados hoje (biometria fica para a issue #55; sem serviço em primeiro plano).
      "android.permission.USE_BIOMETRIC",
      "android.permission.USE_FINGERPRINT",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.RECEIVE_BOOT_COMPLETED",
      "android.permission.DUMP",
      // Referência de instalação da Play Store: nada de rastreio de origem.
      "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
      // Contador no ícone do app: num app disfarçado ele poderia revelar um alerta.
      "android.permission.READ_APP_BADGE",
      "com.sec.android.provider.badge.permission.READ",
      "com.sec.android.provider.badge.permission.WRITE",
      "com.htc.launcher.permission.READ_SETTINGS",
      "com.htc.launcher.permission.UPDATE_SHORTCUT",
      "com.sonyericsson.home.permission.BROADCAST_BADGE",
      "com.sonymobile.home.permission.PROVIDER_INSERT_BADGE",
      "com.anddoes.launcher.permission.UPDATE_COUNT",
      "com.majeur.launcher.permission.UPDATE_BADGE",
      "com.huawei.android.launcher.permission.CHANGE_BADGE",
      "com.huawei.android.launcher.permission.READ_SETTINGS",
      "com.huawei.android.launcher.permission.WRITE_SETTINGS",
      "com.oppo.launcher.permission.READ_SETTINGS",
      "com.oppo.launcher.permission.WRITE_SETTINGS",
      "me.everything.badger.permission.BADGE_COUNT_READ",
      "me.everything.badger.permission.BADGE_COUNT_WRITE",
    ],
  },
  plugins: [
    "expo-router",
    [
      "expo-location",
      {
        // Texto neutro, sem o nome do app nem "ajuda" (issue #139).
        locationWhenInUsePermission: "Sua localização é usada para mostrar os lugares mais perto de você.",
        isAndroidBackgroundLocationEnabled: false,
      },
    ],
    // Mapa sem chave (OpenStreetMap) e Google Maps quando GOOGLE_MAPS_ANDROID_KEY existir.
    "@maplibre/maplibre-react-native",
    ["react-native-maps", googleMapsKey ? { androidGoogleMapsApiKey: googleMapsKey } : {}],
    ["expo-notifications", { defaultChannel: "alertas", color: "#6B2D8F" }],
    // Regras do R8 para o WorkManager do push (ver plugins/withKeepRules.js).
    "./plugins/withKeepRules",
  ],
});
