// Metro padrão do Expo. No web app (iPhone pelo Safari), expo-secure-store
// vira o adaptador de localStorage em src/shared/web/secureStore.ts.
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const webAliases = { "expo-secure-store": path.resolve(__dirname, "src/shared/web/secureStore.ts") };

const resolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && webAliases[moduleName]) return { type: "sourceFile", filePath: webAliases[moduleName] };
  return (resolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
