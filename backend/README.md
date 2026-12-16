# API do Ponto Helô

API em **Vercel Functions** (Node 22, TypeScript) usada pelo app. Endereço: **https://ponto-helo-api.vercel.app**

## Mapa público na web (issue #118)

`https://ponto-helo-api.vercel.app/` serve a página estática de `public/` (sem etapa de build): lista e mapa dos pontos aprovados, sem login, lidos de `GET /api/points`. JavaScript puro (`public/app.js` e as regras puras em `public/lib.js`, verificados pelo `tsc` via JSDoc em `tsconfig.web.json`).

`https://ponto-helo-api.vercel.app/app` serve o app Expo para web, incluindo o mesmo login usado no Android. O `buildCommand` do `vercel.json` executa `scripts/buildWebApp.sh` a cada deploy e publica o export em `public/app`; o CI valida esse mesmo caminho. Cada push/merge em `main` aciona o workflow `Publicar web na Vercel`, que gera e publica o site com a CLI (secret `VERCEL_TOKEN`).

- **Privacidade:** a localização da visitante só é pedida ao tocar no botão e nunca sai do aparelho; a distância é calculada no navegador e a página busca a lista inteira (`?limite=200`). Só aparecem os campos que a API já publica. O site não guarda nada no navegador (nem a lista, nem a posição) e o título da aba é neutro, para não deixar rastro no aparelho (issue #148); a página orienta a usar aba anônima.
- **MapLibre GL JS 6.21.0** copiada sem alterações do pacote npm para `public/vendor/maplibre-gl@6.21.0/` (com `LICENSE.txt`, BSD-3-Clause). Nada vem de CDN. O teste `test/web/page.test.ts` confere o SHA-256 de cada arquivo. Para atualizar: `npm pack maplibre-gl@X`, copiar `dist/maplibre-gl.mjs`, `dist/maplibre-gl-worker.mjs`, `dist/maplibre-gl.css` e `LICENSE.txt` para uma pasta nova `maplibre-gl@X/`, apagar a antiga e trocar a versão e os hashes em `app.js` e no teste.
- **Mapas:** estilos `liberty`/`dark` do OpenFreeMap (seguem `prefers-color-scheme`), os mesmos do app.
- `vercel.json` define `"outputDirectory": "public"`: só essa pasta vira arquivo estático (antes a raiz inteira de `backend/`, inclusive `src/`, era servida).

## Rotas

| Método e rota | Login | O que faz |
|---|---|---|
| `GET /` | não | Mapa público na web (arquivos de `public/`). |
| `GET /api/health` | não | Estado da API. `serverFeatures: true` quando a conta de serviço está configurada. |
| `GET /api/points?lat=&lng=&raio_km=&limite=` | não | Pontos aprovados (só campos públicos). Com `lat`/`lng`, ordenados pela distância, com `distanceM`. Cache de 60 s na CDN e `ETag`. |
| `GET /api/points/{id}` | não | Um ponto aprovado (para o QR code do selo). |
| `GET /api/points/preparing` | não | Comércios mapeados a caminho do mapa: só `name`, `neighborhood` e etapa (`cadastrado`, `criando_conta`, `em_formacao`, `aguardando_aprovacao`). Sem endereço nem posição. Reescrita para `/api/points?action=preparing`. |
| `GET /api/fieldwork/stages` | sim (equipe de campo) | Etapa de cada comércio mapeado: conta, e-mail confirmado, ponto, formação, aprovação. Reescrita para `/api/points?action=fieldwork-stages`. |
| `POST /api/points?action=register` | sim (equipe) | Cadastra o ponto. Com CNPJ, já cria a conta e devolve a senha do primeiro login. |
| `GET /api/points?action=drafts`, `POST ?action=save-draft`, `POST ?action=delete-draft` | sim (equipe) | Rascunhos de cadastro: cada pessoa vê os seus; a administração vê todos. |
| `GET /api/points?action=first-access&id=`, `POST ?action=point-access` | sim (quem cadastrou ou admin) | Senha do primeiro login, guardada cifrada até o ponto entrar; `point-access` gera o acesso de um cadastro sem documento. |
| `GET /api/me?action=document`, `POST ?action=login-document` | sim | Documento do login da própria conta, completo; o `POST` guarda cifrado o que a pessoa digitou ao entrar, se for o dela. |
| `GET /api/admin/training/publish?action=login-document&id=` | admin | Documento de uma conta; o CPF vem só com o meio visível. |
| `POST /api/me?action=partner-start` | sim (ponto) | Primeiro login: apaga a senha provisória e diz se falta aceitar os termos ou trocar a senha. |
| `GET /api/admin/ops` | admin | Registro de operações: falhas e ações, com tipo de conta, aparelho, cidade aproximada e nomes dos campos enviados. A usuária nunca é identificada. |
| `POST /api/route` | não | Rota a pé `{ from: {lat,lng}, to: {lat,lng} }` pelo OSRM/OpenStreetMap, com passos em português. A posição vai no corpo (nunca na URL), é arredondada a ~11 m antes de sair para o provedor e nada é gravado: a mesma rota fica só 10 minutos na memória da função, para poupar o servidor público. Se o provedor cair, devolve linha reta com `approximate: true`. |
| `GET /api/me` | sim | Perfil da conta logada. |
| `POST /api/me?action=register-account` | sim, com identidade verificada | Cria o perfil após validar CPF/CNPJ, nome, consentimento e documento compatível com o tipo de conta. O campo opcional `accessCode` é classificado no servidor (`PH-` para pesquisadora, `AD-` para convite admin) e consumido atomicamente; campos separados antigos continuam aceitos durante a migração de clientes. |
| `POST /api/me?action=company-document` | sim | Grava o CNPJ do ponto, que precisa ser o mesmo do login. Mantido para versões antigas do app. |
| `POST /api/me?action=researcher-code` | sim | Resgata um código individual, válido por sete dias e de uso único, para conceder acesso de pesquisadora a uma conta pessoal. Pode ser informado em Minha conta → Outros acessos ou na tela Coleta em campo. |
| `POST /api/devices` | sim | Registra o token de push do aparelho: `{ deviceId, platform, token }`. |
| `DELETE /api/devices?deviceId=` | sim | Remove o aparelho (logout). |
| `POST /api/alerts` | sim | Pedido de ajuda: `{ key, fix: { lat, lng, accuracy, recordedAt }, destinationPointId? }`. O servidor valida a localização, escolhe o ponto (o destino do modo GPS, se estiver no mapa e a até 5 km, senão o aprovado mais próximo) e os contatos, grava os alertas e envia o push depois da resposta. O estabelecimento não recebe o nome da vítima e o push dele só vibra (canal `alertas-ponto`). |
| `POST /api/alerts?action=cancel` | sim | `{ key, askReason? }`: encerra os próprios alertas. Com `askReason`, registra o cancelamento para a justificativa e tira a avaliação. |
| `POST /api/alerts?action=justify` | sim | `{ key, text }`: motivo do cancelamento; `text: null` quando a pessoa não quer dizer. |
| `GET /api/admin/training/publish?action=cancellations` | admin | Alertas cancelados sem justificativa, com o endereço, sem dizer quem pediu. `POST ...?action=cancellation-review` `{ id, status: "forwarded" \| "dismissed" }` registra o que foi feito. |
| `GET /api/safety-code?point=` | sim | Código de segurança do ponto (4 dígitos, troca a cada 30 min; o anterior vale mais 5 min). Só para a dona do ponto e para quem tem alerta aberto para ele. |
| `POST /api/locations` | sim | Lote de até 50 leituras de GPS: `{ fixes: [...] }`. Leituras do futuro, antigas, imprecisas ou com salto impossível (> 250 km/h) são descartadas. |
| `GET /api/training` | sim | Protocolos no ar (sem gabarito) em `protocols`, com `pending` e a última conclusão; a situação do ponto (selo) em `status`; e tudo o que já foi concluído em `history`. `protocol` é o principal, para os apps antigos. |
| `POST /api/training/progress` | sim | Registra o início (`{ version, protocolId? }`) ou um módulo concluído (com `moduleId`). Sem `protocolId`, vale o principal (igual em submit e check). |
| `POST /api/training/submit` | sim | Envia as respostas `{ version, answers: { módulo: { pergunta: índice } } }`. Aprovação a partir de 80%. `remaining` traz os protocolos que ainda faltam. |
| `POST /api/training/check` | sim | Corrige uma pergunta na hora `{ version, moduleId, questionId, option }` → `{ correct, answer }` (formação em formato de jogo). |
| `POST /api/admin/training/publish` | equipe | Publica nova versão do protocolo principal com o conteúdo enviado e avisa a conta de cada ponto por push. |
| `POST /api/admin/training/publish?action=protocol-publish&id={id}` | admin e pesquisadora | `{ reviewNote?, expectedVersion? }`: publica ou relança um protocolo da biblioteca como versão nova. `Idempotency-Key` faz o reenvio devolver a mesma versão; `expectedVersion` diferente da que está no ar responde `409`. |
| `POST /api/admin/training/publish?action=protocol-retire&id={id}` | admin e pesquisadora | Tira do ar um protocolo adicional. O principal não sai. |
| `POST /api/admin/training/publish?action=researcher-code-issue` | admin | Emite um código individual de pesquisadora, de uso único e validade de sete dias; só o hash é armazenado. |
| `POST /api/admin/training/publish?action=admin-invite-issue` | admin | `{ cpf }`: emite um código individual vinculado a CPF válido, de uso único e validade de 24 horas. A pessoa cria a conta pessoal e a própria senha no cadastro unificado; somente o hash do código e um hash salgado do CPF são armazenados. |
| `POST /api/admin/training/publish?action=researcher-request&id={uid}` | admin | Aprova ou recusa um pedido de acesso a pesquisadora; confere o perfil e aplica a decisão atomicamente no servidor. |
| `GET /api/admin/ops` | equipe | Lista eventos de operações dos últimos 30 dias com metadados minimizados. |
| `POST /api/admin/training/publish?action=ops-review` | equipe | Atualiza a triagem do evento para `under_analysis`, `reviewed` ou `ignored`, registrando UID da revisora e horário. |
| `POST /api/admin/points/decide` | equipe | Aprova ou bloqueia um ponto: `{ pointId, status, criteria, reason? }`. Aprovar exige todos os critérios; bloquear, o motivo. Grava em `points/{id}/decisions` e avisa o estabelecimento. Reescrita para `/api/admin/training/publish?action=decide-point`. |
| `GET /api/email-verification` | sim | Situação da confirmação do e-mail do estabelecimento (issue #181): `{ verified, email (mascarado), resendInS }`. Reescrita para `/api/me?action=email-verification`. |
| `POST /api/email-verification` | sim | `{ action: "send", email }` envia um código de 6 números (só conta de estabelecimento; 15 min, 5 tentativas, reenvio após 60 s, 5 envios/h); `{ action: "confirm", code }` confere. Certo: grava `users/{uid}.emailVerifiedAt` (só a API) e o e-mail confirmado vira o de recuperação. **Sem `SMTP_URL`, `send` responde 503** "Não deu para enviar o código agora. Tente mais tarde." e o estabelecimento não consegue cadastrar o ponto. Trocar e-mail já confirmado pede login recente. Reescrita para `/api/me?action=email-verification`. |
| `GET /api/me?action=recovery-email` | sim | E-mail de recuperação **mascarado** (`{ email: "m***@g***.com" \| null }`); o app nunca recebe o e-mail inteiro (issue #154). |
| `POST /api/me?action=recovery-email` | sim, recente | `{ email }`: cadastra ou troca o e-mail de recuperação. Exige login de até 5 min (`auth_time`): o app pede a senha atual e reautentica antes. Estabelecimento recebe 409: troca pelo código de `/api/email-verification` (issue #181). |
| `POST /api/me?action=recovery-email-remove` | sim, recente | Remove o e-mail de recuperação (e invalida um link pendente). Estabelecimento recebe 409: o e-mail dele é obrigatório. |
| `POST /api/password-reset` | não | `{ document }` (CPF ou CNPJ; apps antigos mandam `{ cpf }`): "Esqueceu a senha?". Responde **sempre** `202 { ok: true }` (exista ou não a conta, tenha ou não e-mail); a busca e o envio rodam depois da resposta (`waitUntil`). Limite por IP (5/min, 429) e por documento (3 a cada 15 min, silencioso). Reescrita para `/api/me?action=password-reset`. |
| `POST /api/password-reset/confirm` | não | `{ token, password }`: troca a senha com o link do e-mail (uso único, 30 min) e encerra as outras sessões. Link inválido/vencido → 410; senha fraca → 422. Reescrita para `/api/me?action=password-reset-confirm`. Usada pela página `public/redefinir.html`. |
| `GET /api/cron/retention` | `SMTP_URL` | **Necessária para estabelecimentos** (confirmação do e-mail, issue #181) e para a recuperação de senha (issue #154): servidor SMTP em formato de URL, ex.: `smtps://conta%40gmail.com:SENHA_DE_APP@smtp.gmail.com:465`. Sem ela, "Esqueceu a senha?" responde normalmente mas nenhum e-mail sai, e o código de confirmação do estabelecimento não é enviado (ele fica sem poder cadastrar o ponto). |
| `MAIL_FROM` | Opcional. Padrão: `"Não responda" <naoresponda@pontohelo.com>`. O domínio precisa estar registrado e verificado no provedor SMTP (SPF e DKIM); sem isso o provedor recusa o envio. O nome mostrado deve ser neutro. **Atenção:** o domínio aparece na caixa de e-mail da usuária e revela o projeto a quem tiver acesso a ela. |
| `PASSWORD_RESET_URL` | Opcional: endereço da página do link, ex.: `https://dominio-neutro.com.br/redefinir.html` (um domínio apontado para este projeto na Vercel). Sem ela, usa `https://<domínio de produção da Vercel>/redefinir.html`, que contém o nome do projeto. |
| `CRON_SECRET` | Rotina diária de retenção (LGPD), chamada pelo Vercel Cron às 06:00 UTC (`vercel.json`). Responde só contagens. |

**Limite de funções:** o plano Hobby da Vercel aceita até 12 funções por deploy. Rotas parecidas ficam na mesma função e o `vercel.json` reescreve a URL (ex.: `/api/training/{progress,submit,check}` → `/api/training?action=`). Um teste falha se `api/` passar de 12 arquivos.

"Login" = cabeçalho `Authorization: Bearer <ID token do Firebase>`. Erros seguem `application/problem+json` (RFC 9457); excesso de pedidos responde `429` com `Retry-After`.

## Como funciona

- **Cadastro e perfis:** a criação do perfil ocorre por `POST /api/me?action=register-account`, com validação de payload e documento no backend. Conta pessoal exige CPF; estabelecimento aceita CPF ou CNPJ. A credencial do Firebase precisa corresponder ao documento normalizado. No cadastro pessoal, um único `accessCode` opcional é classificado pelo prefixo no servidor: `PH-` concede acesso de pesquisadora e `AD-` resgata convite admin. O código de pesquisadora também pode ser resgatado depois, por pessoa autenticada, em Minha conta → Outros acessos; estabelecimento é recusado pelo backend. Os códigos expiram em sete dias, são de uso único e são apagados pela rotina diária após vencer. Admin e pesquisadora são acessos da conta pessoal, resolvidos após autenticação; não há login alfabético ou ativação administrativa por link.
- **Seed administrativo local:** `npm run seed:admin:emulator` exige os emuladores Auth e Firestore, projeto `demo-*`, `ADMIN_SEED_PASSWORD` definido no ambiente e `NODE_ENV` diferente de `production`. O script cria a conta administrativa de referência somente no emulador; não há senha de produção hardcoded nem provisionamento de produção por esse script.
- **Primeiro admin em produção:** somente uma pessoa autorizada no projeto Google Cloud pode executar `npm run admin:bootstrap:first-invite` no Cloud Shell, com o projeto `ponto-helo` selecionado e ADC da própria pessoa. O comando pede CPF e confirmação explícita, falha se já houver admin, convite pendente ou lock de bootstrap, e grava convite hash-only, lock e auditoria numa transação. O código é mostrado uma vez e expira em 24 horas; a pessoa convidada conclui o cadastro normal e escolhe sua própria senha. Não use senha compartilhada, chave de serviço ou escrita manual em `admins/{uid}`.
- **Registro de operações:** os eventos guardam rota, método, horário, duração, status, request ID e mensagem sanitizada. Guardam também tipo de conta, aparelho e sistema (sem modelo), cidade aproximada pela rede e os nomes dos campos enviados. Não armazenam corpo bruto, valores dos campos, credenciais, GPS ou IP; o UID só aparece em conta da equipe ou de ponto. A triagem grava estado, UID da pessoa revisora e horário; eventos e códigos expirados têm retenção limitada.

- **Notificações:** o token FCM fica em `users/{uid}/devices/{deviceId}` (`platform`, `token`, `updatedAt`) e é renovado a cada abertura do app. O envio roda depois da resposta (`waitUntil`), então quem pede ajuda não espera o FCM. Tokens que o FCM diz não existirem mais (`registration-token-not-registered`, o equivalente ao `DeviceNotRegistered`) são apagados. Cada envio fica registrado em `notifications`.
- **Localização:** o app só lê o GPS a cada 25 m e manda em lotes (10 leituras ou 30 s). A última leitura válida fica em `users/{uid}/private/location`; durante um alerta aberto (até 2 h), o trajeto vai para `alerts/{id}/locations`.
- **Formação:** o ponto só aparece no mapa (e só recebe alertas) se estiver `liberado` **e** com a formação em dia em **todos os protocolos no ar**, sempre na última versão; versões antigas nunca são exigidas.
  - *Dados:* `training/current` é o protocolo principal e `training/{id}` os adicionais (sem gabarito; `retiredAt` quando saem do ar). Cada publicação é arquivada em `trainingVersions` e `trainingAnswers`, e nunca é sobrescrita. `contentHash` identifica o conteúdo.
  - *Ponto:* `points/{uid}/trainings/{protocolo}-v{versão}` é o histórico, só de inclusão; `points/{uid}.training` é o selo resumido que o mapa lê (`version`, `completedAt`, `score`, `dueAt`). Conclusões anteriores ao histórico são lidas de `trainees` e do selo, e copiadas para ele na primeira conclusão nova; não há migração para rodar.
  - *48 horas:* publicar grava `dueAt = publicação + 48 h` em quem tinha selo e manda push. Até lá o selo fica `atualizacao_pendente` e o ponto continua no mapa; depois sai até concluir. Um prazo que já corre não recomeça com outra publicação. A situação é calculada a cada leitura, sem tarefa agendada.
  - *Repetição e concorrência:* a versão sobe numa transação, então duas publicações ao mesmo tempo não usam o mesmo número; concluir a mesma versão duas vezes cai no mesmo documento. Tudo fica em `points/{uid}/trainingEvents` (só inclusão, sem IP).
  - *Conteúdo:* o conteúdo vigente é o da v2 (`src/modules/training/content/protocolo-v2.ts`), alinhado ao Manual do Funcionário: aviso de aproximação, código de segurança, sinal de ajuda, variar a abordagem, avisar a segurança e não deixá-la sozinha (issue #110). A v1 (`protocolo-v1.ts`) fica como registro do que já foi publicado. O texto **precisa ser validado pelas especialistas do projeto** antes do uso real; para publicar a versão nova (só se o conteúdo mudou): `npx tsx scripts/seed-training.ts` (com a conta de serviço).
- **Retenção (LGPD, issue #77):** a rotina diária anonimiza alertas com mais de 12 meses (apaga o trajeto e troca o documento por um resumo com mês, tipo de destino, ponto, situação, desfecho e minutos até encerrar), apaga a última localização parada há mais de 24 h, os registros de `notifications` com mais de 12 meses e convites/códigos vencidos (inclusive admin). Até 1.000 itens por etapa por dia; uma etapa com erro não impede as outras e a resposta vira `500`. A consulta da última localização usa o índice de `mobile/firebase/firestore.indexes.json`. Detalhes em [`docs/lgpd.md`](../docs/lgpd.md).
- **Código de segurança:** HMAC-SHA256 do segredo do ponto com o número da janela de 30 min, reduzido a 4 dígitos (como no TOTP). O segredo fica em `pointSecrets/{pointId}`, criado na primeira consulta e negado a todos nas regras do Firestore; o código nunca é gravado.
- **Idempotência:** o ID do alerta é `{key}_{destinatário}`; repetir o pedido não duplica.

## Segurança

- **Limite de requisições:** `alerts` 10/min, `locations` 30/min, `devices` 10/min, `me` 30/min, `safety-code` 30/min, `training/submit` 10/min, `training/progress` 30/min, `admin/training/publish` 5/min e emissão de convites admin 5/15 min por conta (uid); `route` 20/min por IP (`src/app/rateLimits.ts`). Acima disso a resposta é `429` com `Retry-After`. A contagem é em memória, então vale **por instância** da função: segura rajadas de um cliente, não um ataque distribuído. Para um limite global, basta outra implementação de `RateLimiter` (ex.: Upstash/Vercel KV) no lugar de `FixedWindowRateLimiter`.
- **Erros:** todo handler passa por `endpoint()`, e `src/app/errorMapper.ts` é o único lugar que traduz erros em status e mensagens genéricas em português. Erros inesperados (Firebase, OSRM, bugs) viram `503` sem detalhes; o erro completo só vai para o log da Vercel.
- **Cabeçalhos** (`vercel.json`, aplicados também por `scripts/serve.ts`): `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'` (API JSON, nada para carregar), `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `Permissions-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` (mais restrito que `strict-origin-when-cross-origin`), `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Resource-Policy: cross-origin`.
- **Cabeçalhos da página** (regra `/((?!api/).*)`, tudo fora de `/api`): `Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https://tiles.openfreemap.org; connect-src 'self' https://tiles.openfreemap.org; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`, sem `unsafe-inline` nem `unsafe-eval`. A MapLibre 6 carrega o worker como módulo do próprio site (`maplibre-gl-worker.mjs`), então `worker-src 'self'` basta (sem `blob:`); `data:` em `img-src` é para os ícones SVG embutidos no CSS da MapLibre e `blob:` para imagens que ela gera. Estilos inline via JavaScript (`element.style`) não são bloqueados pela CSP. `Permissions-Policy: geolocation=(self)` (a página pede a localização), `Cross-Origin-Resource-Policy: same-origin` e sem CORS. `/vendor/*` tem cache de um ano (`immutable`), porque a versão está no caminho.
- **HSTS sem `preload`:** entrar na lista de preload dos navegadores é difícil de desfazer e vale para o domínio inteiro (`vercel.app` não é nosso); o `max-age` de um ano já protege quem acessa.
- **CORS `*` e CSRF:** o login vai no cabeçalho `Authorization: Bearer`, nunca em cookie, então outro site não consegue fazer pedidos autenticados em nome de ninguém (CSRF não se aplica). Por isso o CORS aberto é seguro e permite o app nativo e a web.

## Estrutura

Organizado por funcionalidade. Cada módulo tem o modelo e as regras puras, as portas (`ports.ts`, interfaces), um arquivo por caso de uso e os adaptadores em `infra/`. Os casos de uso dependem só das portas.

```
api/                    rotas da Vercel (só HTTP: lê a requisição, chama o caso de uso, responde)
public/                 mapa público na web (HTML, CSS, JS puro e a MapLibre em vendor/)
src/modules/
  points/               pontos públicos: ListPublicPoints, GetPublicPoint; leitura REST e Admin
  route/                rota a pé: PlanWalkingRoute; adaptador OSRM com reserva em linha reta
  alerts/               pedido de ajuda: CreateAlerts, DispatchNotifications
  safetyCode/           código de segurança rotativo do ponto: GetSafetyCode
  locations/            leituras de GPS: IngestLocations; última localização no Firestore
  devices/              tokens e envio de push: RegisterDevice, RemoveDevice, NotifyUser
  account/              perfil, contatos e equipe (admins): GetProfile
  training/             formação dos pontos: GetTrainingProtocol, SubmitTraining, RecordModuleProgress, PublishProtocolVersion
  retention/            retenção e anonimização (LGPD): ApplyRetention
  passwordReset/        e-mail de recuperação e "Esqueceu a senha?" (CPF ou CNPJ): ManageRecoveryEmail, RequestPasswordReset, ConfirmPasswordReset; envio por SMTP
  emailVerification/    código de confirmação do e-mail do estabelecimento: SendVerificationCode, ConfirmVerificationCode, GetVerificationStatus
src/shared/             geo, relógio, configuração, app do Firebase Admin, helpers HTTP, limitador
src/app/                composição (container.ts), tradução de erros, endpoint() e limites por rota
test/                   espelha src/; test/support tem o banco e o Firestore em memória
```

## Desenvolver

```bash
cd backend
npm ci
npm test            # testes
npm run coverage    # cobertura
npx vercel dev      # roda local (precisa das variáveis abaixo)
npx tsx scripts/serve.ts  # rotas públicas e a página de public/ sem a CLI da Vercel (usado pelo OWASP ZAP no CI)
```

| Variável (Vercel) | Uso |
|---|---|
| `FIREBASE_PROJECT_ID` | ID do projeto Firebase |
| `FIREBASE_API_KEY` | Chave web do Firebase (pública, a mesma do app) |
| `OSRM_URL` | Opcional: servidor de rotas próprio (padrão: routing.openstreetmap.de, perfil a pé) |
| `REVERSE_GEOCODING_ENDPOINT` | Opcional: endereço de alerta cancelado sem justificativa (padrão: nominatim.openstreetmap.org) |
| `FIREBASE_SERVICE_ACCOUNT` | JSON da conta de serviço **em base64**. Sem ela, só as rotas públicas funcionam. |
| `SMTP_URL` | **Necessária para estabelecimentos** (confirmação do e-mail, issue #181) e para a recuperação de senha (issue #154): servidor SMTP em formato de URL, ex.: `smtps://conta%40gmail.com:SENHA_DE_APP@smtp.gmail.com:465`. Sem ela, "Esqueceu a senha?" responde normalmente mas nenhum e-mail sai, e o código de confirmação do estabelecimento não é enviado (ele fica sem poder cadastrar o ponto). |
| `MAIL_FROM` | Opcional. Padrão: `"Não responda" <naoresponda@pontohelo.com>`. O domínio precisa estar registrado e verificado no provedor SMTP (SPF e DKIM); sem isso o provedor recusa o envio. O nome mostrado deve ser neutro. **Atenção:** o domínio aparece na caixa de e-mail da usuária e revela o projeto a quem tiver acesso a ela. |
| `PASSWORD_RESET_URL` | Opcional: endereço da página do link, ex.: `https://dominio-neutro.com.br/redefinir.html` (um domínio apontado para este projeto na Vercel). Sem ela, usa `https://<domínio de produção da Vercel>/redefinir.html`, que contém o nome do projeto. |
| `CRON_SECRET` | Valor aleatório (`openssl rand -hex 32`) que o Vercel Cron envia como `Authorization: Bearer`. Sem ela, a rotina de retenção fica fechada (503). |

Rotação de cada uma: [`docs/operacao.md`](../docs/operacao.md#segredos-e-rotação). De onde vem cada uma: wiki [Chaves e Configuração](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Chaves-e-Configura%C3%A7%C3%A3o).

Publicação automática: o workflow `Publicar web na Vercel` usa o secret `VERCEL_TOKEN` do GitHub. Consulte [`docs/operacao.md`](../docs/operacao.md#publicação-automática-na-vercel). Publicação manual: vincule o projeto uma vez com `npx vercel link --project ponto-helo-api`; depois, dentro de `backend/`, execute `npx vercel build --prod` e `npx vercel deploy --prebuilt --prod`. O pré-build local é necessário porque `buildWebApp.sh` também precisa do diretório irmão `mobile/`.
