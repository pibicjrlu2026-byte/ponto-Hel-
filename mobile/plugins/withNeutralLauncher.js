// Nome e ícone neutros fora do app (issue #139). O sistema mostra o rótulo do
// aplicativo em Configurações, nas notificações e nos pedidos de permissão, e ele
// não muda com o app instalado: por isso é "Calculadora" para todo mundo. Na lista
// de apps há dois atalhos (activity-alias): o neutro, ligado na instalação, e o da
// marca, que o módulo LauncherName liga no celular do estabelecimento e da equipe.
const fs = require("node:fs");
const path = require("node:path");
const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");

const NEUTRAL_LABEL = "Calculadora";
const BRAND_LABEL = "Ponto Helô";
const MAIN_ACTIVITY = ".MainActivity";
const LAUNCHER = "android.intent.category.LAUNCHER";

const isLauncher = (filter) => (filter.category ?? []).some((c) => c.$["android:name"] === LAUNCHER);

const alias = (name, enabled, label, icon) => ({
  $: {
    "android:name": name,
    "android:targetActivity": MAIN_ACTIVITY,
    "android:enabled": String(enabled),
    "android:exported": "true",
    "android:label": label,
    "android:icon": icon,
    "android:roundIcon": icon,
  },
  "intent-filter": [{ action: [{ $: { "android:name": "android.intent.action.MAIN" } }], category: [{ $: { "android:name": LAUNCHER } }] }],
});

/** Troca o atalho da MainActivity pelos dois alias. Pode rodar mais de uma vez. */
function neutralManifest(manifest, packageName) {
  const app = manifest.manifest.application[0];
  const main = app.activity.find((a) => a.$["android:name"] === MAIN_ACTIVITY);
  if (!main) throw new Error("withNeutralLauncher: MainActivity não encontrada no AndroidManifest");
  app.$["android:label"] = NEUTRAL_LABEL;
  main["intent-filter"] = (main["intent-filter"] ?? []).filter((f) => !isLauncher(f));
  const names = [`${packageName}.LauncherNeutral`, `${packageName}.LauncherBrand`];
  app["activity-alias"] = [
    ...(app["activity-alias"] ?? []).filter((a) => !names.includes(a.$["android:name"])),
    alias(names[0], true, NEUTRAL_LABEL, "@mipmap/ic_launcher"),
    alias(names[1], false, BRAND_LABEL, "@mipmap/ic_launcher_brand"),
  ];
  return manifest;
}

const ADAPTIVE_ICON = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/launcher_brand_background"/>
    <foreground android:drawable="@drawable/launcher_brand_foreground"/>
    <monochrome android:drawable="@drawable/launcher_brand_monochrome"/>
</adaptive-icon>
`;

/** Ícone da marca: o Expo só gera o ícone principal, que agora é o neutro. */
function writeBrandIcon(projectRoot, platformRoot) {
  const res = path.join(platformRoot, "app", "src", "main", "res");
  const put = (dir, name, write) => {
    fs.mkdirSync(path.join(res, dir), { recursive: true });
    write(path.join(res, dir, name));
  };
  const copy = (asset, dir, name) => put(dir, name, (to) => fs.copyFileSync(path.join(projectRoot, "assets", asset), to));
  put("mipmap-anydpi-v26", "ic_launcher_brand.xml", (to) => fs.writeFileSync(to, ADAPTIVE_ICON));
  copy("icon.png", "mipmap-xxxhdpi", "ic_launcher_brand.png");
  for (const layer of ["background", "foreground", "monochrome"]) copy(`android-icon-${layer}.png`, "drawable-xxxhdpi", `launcher_brand_${layer}.png`);
}

module.exports = function withNeutralLauncher(config) {
  const withManifest = withAndroidManifest(config, (cfg) => {
    cfg.modResults = neutralManifest(cfg.modResults, cfg.android.package);
    return cfg;
  });
  return withDangerousMod(withManifest, [
    "android",
    (cfg) => {
      writeBrandIcon(cfg.modRequest.projectRoot, cfg.modRequest.platformProjectRoot);
      return cfg;
    },
  ]);
};
module.exports.neutralManifest = neutralManifest;
