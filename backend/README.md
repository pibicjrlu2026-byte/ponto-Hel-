# API do Ponto Helô

API em **Vercel Functions** (Node 22, TypeScript) usada pelo app. Endereço: **https://ponto-helo-api.vercel.app**

## Rotas

| Método e rota | Login | O que faz |
|---|---|---|
| `GET /api/health` | não | Estado da API. `serverFeatures: true` quando a conta de serviço está configurada. |
| `GET /api/points?lat=&lng=&raio_km=&limite=` | não | Pontos aprovados (só campos públicos). Com `lat`/`lng`, ordenados pela distância, com `distanceM`. Cache de 60 s na CDN e `ETag`. |
| `GET /api/points/{id}` | não | Um ponto aprovado (para o QR code do selo). |
| `POST /api/route` | não | Rota a pé `{ from: {lat,lng}, to: {lat,lng} }` pelo OSRM/OpenStreetMap, com passos em português. A posição vai no corpo (nunca na URL), é arredondada a ~11 m antes de sair para o provedor e nada é guardado. Se o provedor cair, devolve linha reta com `approximate: true`. |
| `GET /api/me` | sim | Perfil da conta logada. |
| `POST /api/devices` | sim | Registra o token de push do aparelho: `{ deviceId, platform, token }`. |
| `DELETE /api/devices?deviceId=` | sim | Remove o aparelho (logout). |
| `POST /api/alerts` | sim | Pedido de ajuda: `{ key, fix: { lat, lng, accuracy, recordedAt } }`. O servidor valida a localização, escolhe o ponto aprovado mais próximo (até 5 km) e os contatos, grava os alertas e envia o push depois da resposta. |
| `POST /api/locations` | sim | Lote de até 50 leituras de GPS: `{ fixes: [...] }`. Leituras do futuro, antigas, imprecisas ou com salto impossível (> 250 km/h) são descartadas. |

"Login" = cabeçalho `Authorization: Bearer <ID token do Firebase>`. Erros seguem `application/problem+json` (RFC 9457).

## Como funciona

- **Notificações:** o token FCM fica em `users/{uid}/devices/{deviceId}` (`platform`, `token`, `updatedAt`) e é renovado a cada abertura do app. O envio roda depois da resposta (`waitUntil`), então quem pede ajuda não espera o FCM. Tokens que o FCM diz não existirem mais (`registration-token-not-registered`, o equivalente ao `DeviceNotRegistered`) são apagados. Cada envio fica registrado em `notifications`.
- **Localização:** o app só lê o GPS a cada 25 m e manda em lotes (10 leituras ou 30 s). A última leitura válida fica em `users/{uid}/private/location`; durante um alerta aberto (até 2 h), o trajeto vai para `alerts/{id}/locations`.
- **Idempotência:** o ID do alerta é `{key}_{destinatário}`; repetir o pedido não duplica.

## Estrutura

```
api/            rotas (só HTTP: lê a requisição, chama o caso de uso, responde)
src/domain/     regras puras e interfaces (ports.ts)
src/services/   casos de uso: CreateAlerts, DispatchNotifications, IngestLocations, RegisterDevice, ListPublicPoints
src/infra/      Firebase Admin (Firestore + FCM) e leitura REST pública
src/http/       respostas, verificação do ID token, composição (container.ts)
test/           testes com um banco em memória que implementa as mesmas portas
```

## Desenvolver

```bash
cd backend
npm ci
npm test            # testes
npm run coverage    # cobertura
npx vercel dev      # roda local (precisa das variáveis abaixo)
npx tsx scripts/serve.ts  # rotas públicas sem a CLI da Vercel (usado pelo OWASP ZAP no CI)
```

| Variável (Vercel) | Uso |
|---|---|
| `FIREBASE_PROJECT_ID` | ID do projeto Firebase |
| `FIREBASE_API_KEY` | Chave web do Firebase (pública, a mesma do app) |
| `OSRM_URL` | Opcional: servidor de rotas próprio (padrão: routing.openstreetmap.de, perfil a pé) |
| `FIREBASE_SERVICE_ACCOUNT` | JSON da conta de serviço **em base64**. Sem ela, só as rotas públicas funcionam. |

De onde vem cada uma: wiki [Chaves e Configuração](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Chaves-e-Configura%C3%A7%C3%A3o).

Publicar: `npx vercel deploy --prod` dentro de `backend/` (projeto `ponto-helo-api`).
