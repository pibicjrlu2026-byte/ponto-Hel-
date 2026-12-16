#!/usr/bin/env bash
# Assina o APK com a chave do projeto (issue #88), no lugar da chave de debug.
# Uso: apk-sign.sh arquivo.apk chave.jks
# Senhas só por variável de ambiente, para não aparecerem na lista de processos.
set -euo pipefail

APK="$1"
KEYSTORE="$2"
: "${ANDROID_KEYSTORE_PASSWORD:?falta o secret ANDROID_KEYSTORE_PASSWORD}"
: "${ANDROID_KEY_ALIAS:?falta o secret ANDROID_KEY_ALIAS}"
: "${ANDROID_KEY_PASSWORD:?falta o secret ANDROID_KEY_PASSWORD}"
export ANDROID_KEYSTORE_PASSWORD ANDROID_KEY_PASSWORD

APKSIGNER="${APKSIGNER:-$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)apksigner}"
"$APKSIGNER" sign --ks "$KEYSTORE" --ks-key-alias "$ANDROID_KEY_ALIAS" \
  --ks-pass env:ANDROID_KEYSTORE_PASSWORD --key-pass env:ANDROID_KEY_PASSWORD "$APK"

# A chave de debug do Android sempre tem este nome: se ainda aparecer, o APK não pode sair.
CERTS=$("$APKSIGNER" verify --print-certs "$APK")
if grep -qi "CN=Android Debug" <<<"$CERTS"; then
  echo "::error::O APK continua assinado com a chave de debug."
  exit 1
fi
echo "$CERTS" | grep "SHA-256"
