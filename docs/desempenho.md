# Metas de desempenho no celular

Issue de origem: #76. Ela foi escrita para um site (LCP, CLS, Lighthouse CI, larguras de tela em px). O Ponto Helô hoje é um **app Android nativo** (Expo/React Native com Hermes), então as metas foram traduzidas para o que faz sentido num APK:

| Meta da issue (web) | Equivalente no app | Como é verificado |
|---|---|---|
| LCP < 2,5 s em celular intermediário com 4G | **Abertura a frio < 3 s** num celular intermediário | Medição manual com `adb` (abaixo), a cada release |
| Lighthouse CI com orçamento que reprova o PR | **Orçamento de tamanho do APK** que reprova o PR | Job **Gerar APK**, passo *Metas de desempenho*, script [`.github/scripts/apk-budget.sh`](../.github/scripts/apk-budget.sh) |
| Nenhuma fonte externa baixada | O app usa só as fontes do sistema (não há `expo-font` nem `fontFamily`) | O mesmo passo reprova se o bundle JS citar `fonts.googleapis.com` ou `fonts.gstatic.com` |
| Sem sourcemaps no bundle de produção | Nenhum `*.map` dentro do APK | O mesmo passo lista o APK e reprova se houver `*.map` |
| Imagens comprimidas, logotipo leve | PNGs de `mobile/assets` recomprimidos sem perda | Conferido pixel a pixel neste PR (abaixo) |
| CLS < 0,1; sem rolagem horizontal em 320–1440 px | Não se aplica do mesmo jeito: telas nativas com layout flexível, sem rolagem horizontal | Prints do roteiro do Maestro (Pixel 6) em `mobile/docs/telas`; conferir em tela pequena a cada mudança visual |

## Orçamento de tamanho do APK

Medido em 08/12/2026 no CI:

| Build | ABIs | Tamanho atual | Orçamento |
|---|---|---|---|
| PR | `arm64-v8a` | 44 MiB | **50 MiB** |
| `main`, tags e execução manual | `arm64-v8a` + `x86_64` | 78,6 MiB (release `apk-latest`) | **90 MiB** |

A margem (cerca de 12–15%) absorve atualizações normais de dependências. Se o passo reprovar:

1. Veja no resumo do job o tamanho do APK e do bundle JS (`assets/index.android.bundle`).
2. Procure a causa: dependência nova com código nativo (`.so`), imagem grande, biblioteca JS pesada.
3. Só aumente o orçamento (em `.github/workflows/ci.yml`, variável `APK_BUDGET_MB`) com justificativa no PR, e atualize esta tabela.

Já ajudam a manter o tamanho: R8 (minificação do Java/Kotlin) no build release, bytecode Hermes, PR compilando só `arm64-v8a`.

## Abertura a frio < 3 s

Celular de referência: intermediário Android (ex.: 4 GB de RAM, Android 12 ou mais novo). Medir com o APK release (não o de desenvolvimento, que é muito mais lento):

```bash
adb install -r ponto-helo.apk
adb shell am force-stop io.github.pibicjrlu2026byte.pontohelo
adb shell am start -W -n io.github.pibicjrlu2026byte.pontohelo/.MainActivity
```

A saída traz `TotalTime` (ms) até a primeira tela desenhada pelo Android. Repita 5 vezes (com `force-stop` antes de cada uma) e use a mediana. Meta: **`TotalTime` < 3000 ms**. Como o React Native ainda carrega o JS depois da primeira tela nativa, confira também a olho que a calculadora (disfarce) ou o mapa aparece em menos de 3 s; para medir com precisão, grave a tela (`adb shell screenrecord`) e conte os quadros.

Anote o resultado (aparelho, Android, versão do APK, mediana) na descrição da release ou num comentário da issue #76.

## Imagens

Os PNGs de `mobile/assets` foram recomprimidos sem perda (verificação pixel a pixel em RGBA): `android-icon-background.png` 17,5 → 6,8 KB, `android-icon-foreground.png` 78,8 → 76,4 KB, `android-icon-monochrome.png` 4,1 → 3,6 KB, `favicon.png` 1,1 → 1,1 KB, `icon.png` 393 → 390 KB; `splash-icon.png` já estava otimizado. O ganho no APK é pequeno, porque o `expo prebuild` gera os ícones do Android (mipmaps) a partir desses arquivos; o `icon.png` grande só serve de fonte. WebP não foi adotado nos arquivos-fonte porque o Expo espera PNG para ícones e splash.

Imagens novas: prefira PNG com paleta (ou WebP para fotos) e rode uma ferramenta sem perda (`oxipng -o max`, `zopflipng`) antes de versionar.
