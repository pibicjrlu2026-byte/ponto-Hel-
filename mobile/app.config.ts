import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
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
  signing: process.env.APK_SIGNING === "release" ? "Assinado com a chave própria do projeto (não é da Play Store)" : "Chave de debug do React Native (APK de teste, não é da Play Store)",
};

// Território (issue #119): centro do mapa, zoom, fuso e serviços locais vêm da
// configuração única em backend/public/territorios.json (a mesma da API e do
// site). TERRITORIO escolhe qual entra no build; sem ele, o padrão do arquivo.
const TERRITORIES_FILE = join(typeof __dirname === "string" ? __dirname : process.cwd(), "..", "backend/public/territorios.json");
function territoryFromConfig(): unknown {
  try {
    const config = JSON.parse(readFileSync(TERRITORIES_FILE, "utf8")) as { default?: string; territories?: { id?: string }[] };
    const wanted = process.env.TERRITORIO?.trim() || config.default;
    const territory = config.territories?.find((t) => t.id === wanted);
    if (!territory) throw new Error(`Território "${wanted}" não está em backend/public/territorios.json`);
    return territory;
  } catch (e) {
    // Território pedido e não encontrado é erro de build; arquivo ausente cai no padrão embutido no app.
    if (process.env.TERRITORIO) throw e;
    return null;
  }
}

// Questionário de usabilidade (issue #117): só nos APKs da fase de testes.
// FASE_DE_TESTES=0 tira o convite do build.
const usabilitySurvey = process.env.FASE_DE_TESTES?.trim() !== "0";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Ponto Helô",
  slug: "ponto-helo",
  scheme: "pontohelo",
  version,
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  extra: { mapProvider: googleMapsKey ? "google" : "osm", build, territory: territoryFromConfig(), usabilitySurvey },
  android: {
    ...(hasGoogleServices ? { googleServicesFile } : {}),
    // Provisório: confirmar o identificador definitivo antes do primeiro APK distribuído.
    package: "io.github.pibicjrlu2026byte.pontohelo",
    versionCode,
    // Sem backup automático: tokens, sessão e código do disfarce não saem do aparelho.
    allowBackup: false,
    // Fora do app, nome e ícone de calculadora comum; o atalho com a marca vem de withNeutralLauncher (issue #139).
    icon: "./assets/icon-neutral.png",
    adaptiveIcon: {
      backgroundColor: "#1F1A1E",
      foregroundImage: "./assets/android-icon-neutral-foreground.png",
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
      // Sem acesso a fotos nem detecção de print (o bloqueio de gravação de tela foi descartado, issue #140).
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
  // iPhone (issue: app no iOS): mesmo app publicado como web app em /app do site,
  // instalável pelo Safari em "Adicionar à Tela de Início". O bloco ios deixa o
  // build nativo pronto para quando houver conta Apple Developer.
  ios: {
    bundleIdentifier: "io.github.pibicjrlu2026byte.pontohelo",
    supportsTablet: false,
    buildNumber: String(versionCode),
  },
  web: {
    bundler: "metro",
    output: "single",
    name: "Ponto Helô",
    shortName: "Ponto Helô",
    themeColor: "#86366A",
    backgroundColor: "#FBF8F7",
    favicon: "./assets/icon.png",
  },
  // WEB_BASE_URL=/app no build do site: os arquivos ficam em backend/public/app.
  experiments: { ...(config.experiments ?? {}), ...(process.env.WEB_BASE_URL ? { baseUrl: process.env.WEB_BASE_URL } : {}) },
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
    // Nome e ícone neutros na lista de apps, em Configurações e nas notificações (issue #139).
    "./plugins/withNeutralLauncher",
  ],
});
