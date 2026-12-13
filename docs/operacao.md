# Operação e governança

Issue de origem: #78. Ela foi escrita para o plano antigo (site com Supabase). Aqui está adaptada ao que roda hoje: **app Android**, **API na Vercel**, **Firestore em São Paulo no plano gratuito Spark** (sem exportação gerenciada e sem Cloud Functions) e **GitHub Actions**.

Itens que só a conta dona (`pibicjrlu2026-byte`) consegue fazer estão marcados como **[dona]** e acompanhados na issue #92.

| Tema | Onde |
|---|---|
| Vulnerabilidades | [`SECURITY.md`](../SECURITY.md) |
| Revisão obrigatória | [`.github/CODEOWNERS`](../.github/CODEOWNERS) |
| Checklist de PR | [`.github/pull_request_template.md`](../.github/pull_request_template.md) |
| Licença | [`LICENSE`](../LICENSE) (todos os direitos reservados) |
| Dados pessoais e incidentes | [`lgpd.md`](lgpd.md) |
| Metas de desempenho | [`desempenho.md`](desempenho.md) |

## Segredos e rotação

Regra: segredo só em variável de ambiente ou *secret*, nunca no código. O `.gitignore` bloqueia `.env*`, `google-services.json` e `*service-account*.json`, e o job **Segurança — segredos no código e no histórico** (gitleaks) reprova o PR que tentar versionar um. Este documento lista **só os nomes**.

### GitHub Actions (Settings → Secrets and variables → Actions) **[dona]**

| Nome | O que é | Como rotacionar |
|---|---|---|
| `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`, `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID` | Configuração web do Firebase embutida no APK (pública por natureza; quem protege os dados são as regras do Firestore) | A chave de API: Google Cloud → APIs e serviços → Credenciais → criar chave nova com as mesmas restrições, atualizar o secret e a variável `FIREBASE_API_KEY` da Vercel, gerar APK novo e só então apagar a antiga. Os outros valores só mudam se o projeto Firebase mudar. |
| `GOOGLE_MAPS_ANDROID_KEY` | Chave do Maps SDK for Android (opcional) | Criar chave nova restrita ao pacote e ao SHA-1, atualizar o secret, gerar APK, apagar a antiga. |
| `GOOGLE_MAPS_WEB_KEY` | Chave da Maps JavaScript API para o app web em `/app` (opcional; vai no código do navegador, então é pública por natureza e quem protege é a restrição) | Google Cloud → Credenciais → criar chave com **restrição de sites** `https://ponto-helo-api.vercel.app/*` e **só a Maps JavaScript API**; atualizar o secret, gerar o app web com `EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY` e publicar; apagar a antiga. Não reaproveitar a chave do Android: ela é restrita ao app e não funciona no navegador. |
| `GOOGLE_SERVICES_JSON` | `google-services.json` em base64 (push FCM) | Firebase → Configurações do projeto → app Android → baixar de novo; `base64 -i google-services.json` e atualizar o secret. Muda só se o app Android for recriado. |
| `DEMO_CPF`, `DEMO_PASSWORD`, `DEMO_PARTNER_CPF`, `DEMO_PARTNER_PASSWORD` | Contas de teste da gravação no emulador | Trocar a senha da conta no Firebase Authentication e atualizar o secret. Nunca usar CPF ou senha de pessoa real. |
| `VERCEL_PRODUCTION_DEPLOY_HOOK` | URL secreta do Deploy Hook de produção, acionado pelo GitHub Actions em cada push/merge na `main` | O proprietário do projeto precisa conectar o repositório Git à Vercel e criar o hook para `main`; alguém com permissão de administrador no GitHub salva a URL como secret do repositório. Se vazar, revogar o hook e criar outro; atualizar o secret. |

### Vercel (projeto `ponto-helo-api` → Settings → Environment Variables) **[dona]**

| Nome | O que é | Como rotacionar |
|---|---|---|
| `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`, `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID` | Configuração pública do app Firebase Web, necessária no build de `/app` | Manter os valores da Wiki **Chaves e Configuração** nos ambientes **Production** e **Preview** como configuração (`Config`), não como segredo. A API key é pública por design e protegida pelas regras do Firebase. |
| `FIREBASE_SERVICE_ACCOUNT` | JSON da conta de serviço do Firebase em base64 (**o segredo mais sensível**: acesso total ao banco) | Google Cloud → IAM → Contas de serviço → a conta do Firebase Admin → Chaves → **Adicionar chave** (JSON); `base64 -i chave.json`, atualizar a variável, **redeploy**, conferir `GET /api/health` (`serverFeatures: true`), **excluir a chave antiga** no console e apagar o arquivo local. |
| `CRON_SECRET` | Senha que o Vercel Cron envia à rotina de retenção | Gerar um valor aleatório (`openssl rand -hex 32`), atualizar a variável e fazer redeploy. A Vercel passa a enviar o novo valor sozinha. |
| `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY` | Identificação pública do projeto | Junto com a chave de API do app (acima). |
| `OSRM_URL` | Opcional, servidor de rotas | Não é segredo. |

## Publicação automática na Vercel

O workflow `.github/workflows/vercel-production-deploy.yml` dispara a cada push em `main`, incluindo cada merge de PR, e pode ser executado manualmente nessa branch. **Ele ainda não consegue publicar sozinho:** o projeto `ponto-helo-api` está sem repositório Git conectado. Para habilitar:

1. O proprietário do projeto conecta o repositório GitHub `pibicjrlu2026-byte/ponto-Hel-` ao projeto Vercel `ponto-helo-api` e confirma `main` como branch de produção.
2. O proprietário cria em **Settings → Git → Deploy Hooks** um hook ligado à branch `main`.
3. Uma pessoa com permissão de administrador do repositório salva a URL como secret `VERCEL_PRODUCTION_DEPLOY_HOOK` em **Settings → Secrets and variables → Actions**.
4. Execute manualmente **Publicar web na Vercel** na branch `main` para publicar o código já integrado; depois, cada novo merge aciona o deploy.

O hook é uma credencial de deploy: não a coloque no repositório nem em logs. O workflow valida a resposta da Vercel e falha explicitamente se o secret estiver ausente ou o hook não aceitar a requisição. Sem acesso de proprietário/admin, mantenha a publicação manual: com `backend/` como diretório atual, execute `npx vercel link --project ponto-helo-api` uma vez, depois `npx vercel build --prod` e `npx vercel deploy --prebuilt --prod`. O build precisa das variáveis públicas `EXPO_PUBLIC_FIREBASE_*` listadas acima; a API em si continua usando `FIREBASE_API_KEY` e `FIREBASE_PROJECT_ID`.

### Firebase / Google Cloud **[dona]**

- A conta de serviço usada pela API mantém o acesso administrativo rotineiro ao banco. Não criar chaves adicionais; quem precisar testar usa o emulador.
- Para o bootstrap excepcional do primeiro admin, a pessoa autorizada usa sua própria sessão do Google no Cloud Shell e executa `npm run admin:bootstrap:first-invite` em `backend/`. O script confere o projeto `ponto-helo`, exige confirmação interativa, não aceita conta de serviço, verifica admins/convites/lock e registra o operador em `adminAudit`. O convite é de uso único, dura 24 horas e só guarda hashes; a pessoa convidada cria a própria senha no cadastro normal. Nunca envie senha, MFA, token ou chave de serviço por chat.
- O banco PostgreSQL de `database/` (Neon) usa `DATABASE_URL` e `DATABASE_URL_UNPOOLED`: rotacionar a senha do papel no painel do Neon e atualizar onde estiver configurado.
- O protótipo `web/` (legado) cita variáveis do Supabase e Gemini no `.env.example`; não há projeto ativo. Se alguma chave antiga ainda existir no painel do provedor, revogar.

**Quando rotacionar:** imediatamente se houver suspeita de vazamento (siga o plano de incidentes em [`lgpd.md`](lgpd.md#5-plano-de-resposta-a-incidentes)), quando alguém com acesso sair da equipe e, por rotina, a conta de serviço uma vez por semestre.

## Backup do banco

**Decisão: não há backup automático no GitHub Actions.** Um workflow agendado que exportasse o Firestore guardaria dados pessoais (alertas, localização, nomes) em artefatos do GitHub, fora de São Paulo e acessíveis a qualquer pessoa com acesso de escrita ao repositório, inclusive estudantes menores de idade. Criptografar a exportação não resolve bem: a chave teria de ficar num secret do mesmo repositório e o artefato continuaria fora do Brasil. Por isso nada foi implementado nesse caminho.

**Opção recomendada [dona]:** no plano **Blaze** (pago por uso; para o volume do projeto o custo esperado é de centavos por mês, mas é preciso cadastrar cartão e definir alerta de orçamento):

1. Ativar o plano Blaze e criar um **alerta de orçamento** baixo no Google Cloud Billing.
2. Criar um bucket no Cloud Storage em **`southamerica-east1`**, com acesso uniforme, sem acesso público, e regra de ciclo de vida que apaga objetos com mais de 30 dias.
3. Ativar o **backup agendado do Firestore** (Firestore → Recuperação de desastres → Backups, diário, retenção de 7 dias), que fica na mesma região e não precisa de bucket; **ou** a exportação gerenciada para o bucket do passo 2 (`gcloud firestore export gs://<bucket>`) agendada pelo Cloud Scheduler.
4. Opcional: ativar a recuperação a um ponto no tempo (PITR, 7 dias).
5. Testar a restauração num projeto separado pelo menos uma vez por semestre.

Os backups seguem as mesmas regras de retenção da LGPD: dados anonimizados no banco somem dos backups quando estes expiram (7 a 30 dias).

**Hoje (Spark):** as regras do Firestore, os índices e o código estão versionados no Git; o conteúdo do protocolo de formação é recriado por `backend/scripts/seed-training.ts`. Dados de usuárias não têm cópia.

## Alertas de erro (Sentry ou similar)

**Decisão: só documentado, sem código.** Ligar o Sentry exige criar uma conta e um DSN, e no app nativo exige o SDK `@sentry/react-native`, um plugin de build e o envio de sourcemaps para o Sentry, o que não é trivial e mexe no APK. Além disso, relatórios de erro podem carregar dados pessoais (coordenadas, nomes) se não forem filtrados.

O que já existe: erros inesperados da API viram `503` genérico e o detalhe vai para os logs da Vercel (`src/app/errorMapper.ts`); a rotina de retenção responde `500` quando uma etapa falha, o que aparece na aba **Cron Jobs** da Vercel.

Para ativar depois **[dona]**:

1. Criar a organização no Sentry (plano gratuito), região **EU** ou a mais próxima disponível, com *Data Scrubbing* ligado e "Prevent Storing of IP Addresses".
2. API: `@sentry/node` só no `logUnexpectedError`, com `sendDefaultPii: false` e `beforeSend` removendo corpo de requisição; DSN na variável `SENTRY_DSN` da Vercel (desligado quando ausente).
3. Picos de 4xx/5xx: criar alerta no Sentry por taxa de erros, ou usar *Log Drains* da Vercel (plano Pro).
4. App: avaliar `@sentry/react-native` só depois de definir a filtragem de dados, e registrar no inventário da LGPD.

## 2FA e revisão de acessos **[dona]**

1. **2FA obrigatório**: GitHub (organização ou conta dona → Settings → Password and authentication; em organização, *Require two-factor authentication*), Google (contas com acesso ao Firebase/Google Cloud) e Vercel (Account Settings → Authentication).
2. **Proteção da `main`**: exigir PR, revisão de *code owner* e os checks do workflow *CI e APK* (issue #92).
3. **Revisão semestral de acessos** (início de cada semestre letivo e quando alguém sai da equipe):
   - GitHub: Settings → Collaborators. Remover quem saiu; estudantes com papel *Write*, nunca *Admin*.
   - Firebase/Google Cloud: IAM. Só a conta dona e, se preciso, a orientadora com papel de proprietária; estudantes não entram no projeto de produção.
   - Vercel: Team → Members.
   - Chaves da conta de serviço: deve existir **uma** ativa; apagar as demais.
   - Registrar a data da revisão num comentário da issue #92.
