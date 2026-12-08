import { existsSync } from "node:fs";
import type { ConfigContext, ExpoConfig } from "expo/config";

// Google Maps só entra no build quando há chave; sem ela, o mapa usa OpenStreetMap.
const googleMapsKey = process.env.GOOGLE_MAPS_ANDROID_KEY?.trim() || "";
// Arquivo do Firebase para o push (FCM). O workflow cria a partir do secret GOOGLE_SERVICES_JSON.
const googleServicesFile = process.env.GOOGLE_SERVICES_FILE || "./google-services.json";
const hasGoogleServices = existsSync(googleServicesFile);

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Ponto Helô",
  slug: "ponto-helo",
  scheme: "pontohelo",
  version: "0.1.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  extra: { mapProvider: googleMapsKey ? "google" : "osm" },
  android: {
    ...(hasGoogleServices ? { googleServicesFile } : {}),
    // Provisório: confirmar o identificador definitivo antes do primeiro APK distribuído.
    package: "io.github.pibicjrlu2026byte.pontohelo",
    adaptiveIcon: {
      backgroundColor: "#FFFFFF",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    // Localização só com o app aberto (inclusive o trajeto após um alerta) e notificações de alerta.
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION", "POST_NOTIFICATIONS"],
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.CAMERA",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
    ],
  },
  plugins: [
    "expo-router",
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "O Ponto Helô usa sua localização para mostrar o ponto de acolhimento mais próximo.",
        isAndroidBackgroundLocationEnabled: false,
      },
    ],
    // Mapa sem chave (OpenStreetMap) e Google Maps quando GOOGLE_MAPS_ANDROID_KEY existir.
    "@maplibre/maplibre-react-native",
    ["react-native-maps", googleMapsKey ? { androidGoogleMapsApiKey: googleMapsKey } : {}],
    ["expo-notifications", { defaultChannel: "alertas", color: "#6B2D8F" }],
  ],
});
