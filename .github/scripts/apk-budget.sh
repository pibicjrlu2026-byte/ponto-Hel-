#!/usr/bin/env bash
# Metas de desempenho do APK (issue #76). Rodar dentro de mobile/, depois do build.
# Reprova quando:
#   - o APK passa do orçamento de tamanho (APK_BUDGET_MB, em MiB);
#   - há sourcemap (*.map) dentro do APK;
#   - o bundle JS aponta para fontes externas (Google Fonts): o app usa só fontes do sistema.
# Uso: APK_BUDGET_MB=50 bash ../.github/scripts/apk-budget.sh [arquivo.apk]
set -euo pipefail
APK=${1:-ponto-helo.apk}
BUDGET_MB=${APK_BUDGET_MB:?defina APK_BUDGET_MB}
BUNDLE=assets/index.android.bundle

SIZE=$(wc -c < "$APK" | tr -d ' ')
BUDGET=$((BUDGET_MB * 1024 * 1024))
SIZE_MB=$(awk -v s="$SIZE" 'BEGIN { printf "%.1f", s / 1048576 }')
LISTING=$(unzip -Z1 "$APK")
MAPS=$(grep -E '\.map$' <<<"$LISTING" || true)
FONT_FILES=$(grep -c -E '\.(ttf|otf|woff2?)$' <<<"$LISTING" || true)
if grep -qx "$BUNDLE" <<<"$LISTING"; then
  BUNDLE_KB=$(( $(unzip -p "$APK" "$BUNDLE" | wc -c) / 1024 ))
  # grep -c lê tudo (sem SIGPIPE com pipefail); o bytecode Hermes guarda as strings em texto.
  EXTERNAL_FONTS=$(unzip -p "$APK" "$BUNDLE" | grep -a -c -E 'fonts\.(googleapis|gstatic)\.com' || true)
else
  BUNDLE_KB="?"
  EXTERNAL_FONTS=0
  echo "::warning::$BUNDLE não encontrado no APK; checagem de fontes externas pulada."
fi

FAIL=0
STATUS_SIZE="ok"; STATUS_MAPS="ok"; STATUS_FONTS="ok"
if (( SIZE > BUDGET )); then
  STATUS_SIZE="**acima**"; FAIL=1
  echo "::error::APK com ${SIZE_MB} MiB passou do orçamento de ${BUDGET_MB} MiB. Veja docs/desempenho.md antes de aumentar o limite."
fi
if [[ -n "$MAPS" ]]; then
  STATUS_MAPS="**encontrado**"; FAIL=1
  echo "::error::Sourcemap dentro do APK: $(tr '\n' ' ' <<<"$MAPS")"
fi
if (( EXTERNAL_FONTS > 0 )); then
  STATUS_FONTS="**encontrado**"; FAIL=1
  echo "::error::O bundle JS referencia fontes externas (fonts.googleapis.com/fonts.gstatic.com). Use fontes do sistema."
fi

REPORT=$(cat <<MD
### Metas de desempenho do APK (issue #76)

| Checagem | Valor | Situação |
|---|---|---|
| Tamanho do APK | ${SIZE_MB} MiB (orçamento ${BUDGET_MB} MiB) | ${STATUS_SIZE} |
| Bundle JS (\`${BUNDLE}\`) | ${BUNDLE_KB} KiB | — |
| Sourcemaps (\`*.map\`) | $( [[ -n "$MAPS" ]] && wc -l <<<"$MAPS" | tr -d ' ' || echo 0 ) | ${STATUS_MAPS} |
| Fontes externas no bundle | ${EXTERNAL_FONTS} | ${STATUS_FONTS} |
| Arquivos de fonte embutidos | ${FONT_FILES} | — |
MD
)
echo "$REPORT"
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then echo "$REPORT" >> "$GITHUB_STEP_SUMMARY"; fi
exit "$FAIL"
