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
WEB_BASE_URL=/app EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-https://ponto-helo-api.vercel.app}" \
  npx expo export --platform web --output-dir "$OUT" --clear
echo "App web gerado em $OUT"
