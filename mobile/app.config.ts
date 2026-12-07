import type { ConfigContext, ExpoConfig } from "expo/config";

// Valores sensíveis vêm de variáveis de ambiente (EAS ou .env local), nunca do repositório.
const GOOGLE_MAPS_ANDROID_KEY = process.env.GOOGLE_MAPS_ANDROID_KEY;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Ponto Helô",
  slug: "ponto-helo",
  scheme: "pontohelo",
  version: "0.1.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  android: {
    // Provisório: confirmar o identificador definitivo antes do primeiro APK distribuído.
    package: "io.github.pibicjrlu2026byte.pontohelo",
    adaptiveIcon: {
      backgroundColor: "#FFFFFF",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    // Só localização em primeiro plano por enquanto (sem geofencing em segundo plano).
    permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"],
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
    ["react-native-maps", { androidGoogleMapsApiKey: GOOGLE_MAPS_ANDROID_KEY }],
  ],
  experiments: { typedRoutes: true },
});
