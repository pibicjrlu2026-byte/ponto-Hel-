#!/usr/bin/env bash
# Gera o app (Expo) para web em backend/public/app, servido em /app pelo mesmo
# deploy da API. É assim que o iPhone usa o Ponto Helô: Safari > Adicionar à
# Tela de Início. Precisa das variáveis EXPO_PUBLIC_FIREBASE_* (config pública
# do app web do Firebase) e, se houver, EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY (chave web
# do Google Maps, restrita ao domínio; sem ela o mapa é OpenStreetMap). Uso: backend/scripts/buildWebApp.sh && (cd backend && vercel deploy --prod)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/backend/public/app"
cd "$ROOT/mobile"
[ -d node_modules ] || npm ci
rm -rf "$OUT"
# Identidade desta build: o app web compara com /app/version.json e, se o
# servidor tiver uma build mais nova, limpa o cache e recarrega.
COMMIT="$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo local)"
BUILD="$(date -u +%Y%m%d%H%M%S)-${COMMIT:0:7}"
WEB_BASE_URL=/app EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-https://ponto-helo-api.vercel.app}" \
  EXPO_PUBLIC_WEB_BUILD="$BUILD" GIT_COMMIT="$COMMIT" BUILD_DATE="$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  npx expo export --platform web --output-dir "$OUT" --clear
printf '{"build":"%s","commit":"%s"}\n' "$BUILD" "$COMMIT" > "$OUT/version.json"
echo "App web gerado em $OUT (build $BUILD)"
