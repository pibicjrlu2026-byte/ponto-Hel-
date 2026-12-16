#!/usr/bin/env bash
# Gera os arquivos de transparência do APK (rodar dentro de mobile/, depois do build):
#   transparencia/ponto-helo.apk.sha256  resumo SHA-256 para conferir o download
#   transparencia/TRANSPARENCIA.md       versão, commit, execução, certificado, permissões
#   transparencia/sbom.cdx.json          bibliotecas incluídas (CycloneDX)
set -euo pipefail
APK=ponto-helo.apk
OUT=transparencia
mkdir -p "$OUT"
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)

sha256sum "$APK" > "$OUT/$APK.sha256"
SHA=$(cut -d' ' -f1 "$OUT/$APK.sha256")
SIZE=$(du -h "$APK" | cut -f1)
BADGING=$("$BT/aapt2" dump badging "$APK")
PKG=$(echo "$BADGING" | sed -n "s/^package: name='\([^']*\)'.*/\1/p")
VNAME=$(echo "$BADGING" | sed -n "s/.*versionName='\([^']*\)'.*/\1/p")
VCODE=$(echo "$BADGING" | sed -n "s/.*versionCode='\([^']*\)'.*/\1/p")
MINSDK=$(echo "$BADGING" | sed -n "s/^minSdkVersion:'\([^']*\)'.*/\1/p")
TARGETSDK=$(echo "$BADGING" | sed -n "s/^targetSdkVersion:'\([^']*\)'.*/\1/p")
PERMS=$("$BT/aapt2" dump permissions "$APK" | sed -n "s/.*name='\([^']*\)'.*/\1/p" | sort -u)
CERT=$("$BT/apksigner" verify --print-certs "$APK" | sed -n 's/.*certificate SHA-256 digest: //p' | head -1)
if [ "${APK_SIGNING:-}" = release ]; then SIGNING="chave própria do projeto (fora da Play Store)"; else SIGNING="chave de debug padrão do React Native (APK de teste, fora da Play Store)"; fi
SCHEMES=$("$BT/apksigner" verify --verbose "$APK" | grep -E "Verified using v[0-9]" | sed 's/^/  /')

npx --yes @cyclonedx/cyclonedx-npm@4 --omit dev --output-format JSON --output-file "$OUT/sbom.cdx.json" >/dev/null 2>&1 || echo "SBOM não gerado" >&2
LIBS=$(node -e 'try{const s=require("./'"$OUT"'/sbom.cdx.json");console.log((s.components||[]).length)}catch{console.log("?")}')

REPO_URL="${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-pibicjrlu2026-byte/ponto-Hel-}"
cat > "$OUT/TRANSPARENCIA.md" <<MD
## Transparência deste APK

| | |
|---|---|
| Pacote | \`$PKG\` |
| Versão | $VNAME (versionCode $VCODE) |
| Commit | [\`${GIT_COMMIT:0:7}\`]($REPO_URL/tree/$GIT_COMMIT) |
| Execução do CI | ${BUILD_RUN_URL} |
| Gerado em | ${BUILD_DATE} (UTC) |
| Tamanho | $SIZE |
| SHA-256 do APK | \`$SHA\` |
| Certificado (SHA-256) | \`$CERT\` |
| Android | mínimo API $MINSDK, alvo API $TARGETSDK |
| Bibliotecas (SBOM) | $LIBS componentes em \`sbom.cdx.json\` |

**Assinatura:** $SIGNING. Esquemas:
$SCHEMES

**Permissões pedidas pelo APK:**
$(echo "$PERMS" | sed 's/^/- `/; s/$/`/')

Sem localização em segundo plano, câmera, microfone, contatos ou arquivos; backup automático desligado.

### Como conferir

1. Resumo do arquivo: \`sha256sum -c ponto-helo.apk.sha256\` (ou compare com o valor acima).
2. Origem (atestado assinado pelo GitHub/Sigstore): \`gh attestation verify ponto-helo.apk --repo ${GITHUB_REPOSITORY:-pibicjrlu2026-byte/ponto-Hel-}\`
3. Certificado: \`apksigner verify --print-certs ponto-helo.apk\` deve mostrar o SHA-256 acima.
4. No app: Minha conta → Sobre e transparência mostra a mesma versão e o mesmo commit.
MD
cat "$OUT/TRANSPARENCIA.md"
