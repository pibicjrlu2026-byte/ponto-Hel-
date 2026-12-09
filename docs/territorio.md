# Como levar o Ponto Helô a outro território

Issue #119. Tudo que era fixo na parte alta de Maceió fica em **um arquivo só**:
[`backend/public/territorios.json`](../backend/public/territorios.json). Ele é lido:

- pela **API** (raio do alerta e recortes de indicadores e exportação), no import de `src/shared/territory/config.ts`;
- pelo **site** (mapa público), que busca `/territorios.json` para o centro e o zoom iniciais;
- pelo **app**, que embute o território escolhido no build (`app.config.ts`, em `extra.territory`).

Nenhum código precisa mudar para um território novo.

## Campos de cada território

| Campo | Exemplo | Para que serve |
|---|---|---|
| `id` | `maceio-parte-alta` | Gravado em `points.territory` e `mappedShops.territory`. Minúsculas, números e hífen (2 a 40). **Não mude depois de usar.** |
| `name` | `Parte alta de Maceió (AL)` | Nome no painel de indicadores e no guia "Como atender" |
| `center` | `{ "lat": -9.5605, "lng": -35.7845 }` | Centro inicial do mapa, antes da localização chegar |
| `zoom.app`, `zoom.web` | `13`, `11` | Zoom inicial no app e no site |
| `areaRadiusKm` | `25` | Até onde, a partir do centro, um lugar conta como deste território (alertas sem ponto) |
| `alertRadiusKm` | `5` | Raio em que o servidor procura o ponto mais próximo de um alerta feito no território |
| `timeZone` | `America/Maceio` | Fuso IANA: define o "dia" dos indicadores e as datas no app |
| `timeZoneLabel` | `Horário de Maceió (UTC−3)` | Texto do fuso |
| `services` | `[{ "name": "SAMU", "phone": "192" }]` | Rede local. 190 e 180 já aparecem sempre; os outros viram botões "Rede local" no guia "Como atender" |

`default` diz qual território vale quando o registro não tem `territory` (dados de antes desta mudança) ou quando o build não escolhe um.

## Passo a passo

1. Acrescente o território em `backend/public/territorios.json` (copie o de Maceió e troque os valores). Rode `npm test` em `backend/`: o teste recusa id repetido, fuso inválido, coordenada fora do lugar ou padrão inexistente.
2. Publique a API (merge na `main`; a Vercel publica). O site e os indicadores já enxergam o território novo.
3. Gere o APK do território com a variável **`TERRITORIO=<id>`** no build (no workflow do CI ou em `eas build`). Sem ela, vale o `default`. Um id que não existe derruba o build, de propósito.
4. Pontos e comércios cadastrados por esse APK saem com o `territory` novo. No app, **Indicadores e exportação** passa a mostrar o seletor de território, e a exportação pode ser filtrada por ele.
5. Revise os textos locais: serviços da rede (`services`) e, se for o caso, o protocolo de formação (publicado pela equipe).

## Exemplo: um segundo território de teste

```json
{
  "id": "arapiraca-teste",
  "name": "Arapiraca (AL), teste",
  "center": { "lat": -9.7525, "lng": -36.6611 },
  "zoom": { "app": 14, "web": 12 },
  "areaRadiusKm": 15,
  "alertRadiusKm": 2,
  "timeZone": "America/Maceio",
  "services": []
}
```

Os testes da API (`backend/test/support/territories.ts`) usam exatamente esse segundo território para conferir que alerta, exportação e indicadores funcionam e aparecem separados sem mudar código.
