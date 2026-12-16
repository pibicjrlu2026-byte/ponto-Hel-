# Ponto Helô — app Android

App mobile do Ponto Helô em React Native com Expo (SDK 58), com login e dados no Firebase (Authentication + Cloud Firestore, região São Paulo).

Plano completo: issues #52, #79 e #80 e a página [Publicação no Android](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Publica%C3%A7%C3%A3o-no-Android) da wiki.

## O que já funciona

- **Mapa público** com os pontos aprovados, sem login: Google Maps quando o build tem `GOOGLE_MAPS_ANDROID_KEY` (Android) ou `EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY` (app web), OpenStreetMap (MapLibre) sem chave ou se o Google recusar a chave.
- Localização só em primeiro plano, pedida uma vez e com orientação quando negada.
- Ponto mais próximo com distância, linha até ele no mapa e acompanhamento enquanto a pessoa anda (só com o app aberto). **"Me leve até lá"** liga o modo GPS: rota a pé pelas ruas desenhada no mapa, próxima virada em destaque, quanto falta, recálculo quando a pessoa sai do caminho e aviso de chegada. Sem internet, a rota vira linha reta. Também dá para abrir em outro app de mapas.
- Botão de emergência com confirmação antes de abrir o discador no 190.
- **Login unificado com CPF ou CNPJ e senha.** A tela de entrar não pede um perfil: o nível de acesso é carregado depois da autenticação. Contas pessoais, inclusive pesquisadoras e admins, entram com CPF; estabelecimentos, com CPF ou CNPJ. O documento é conferido pelos dígitos verificadores e não fica gravado em texto puro; cada documento tem uma única conta. O CPF administrativo de referência é aceito apenas pela conta de seed no emulador de desenvolvimento/teste; não há senha administrativa fixa em produção. Estabelecimento se cadastra com CNPJ ou CPF e e-mail obrigatório, confirmado por um código de 6 números antes de cadastrar o ponto (o e-mail vira o de recuperação de senha).
- **Primeiro acesso, sem conta:** um tour curto pergunta quem vai usar o celular. O estabelecimento abre o app direto, sem código nem disfarce; a usuária segue para criar o código. Se uma conta de usuária entra num celular marcado como estabelecimento, o disfarce liga na hora. Só o celular do estabelecimento pode refazer o tour (Minha conta, sem login).
- **Modo disfarce** obrigatório para a usuária: o app abre como calculadora e volta a se travar quando sai da tela, quando vai para os apps recentes e depois de 3 minutos sem uso (menos durante a rota ou um alerta). O código é criado na própria calculadora, com 2 a 12 teclas, números e contas (ex.: `25`, `1111`, `12+12`, `7×7÷7`); números repetidos valem, mas sequências (`123`, `9876`), `190` e `180` (que abrem o discador) e números com zero à esquerda (que somem do visor) são recusados. Para abrir, digita o código e toca em "=" (a conta aparece normalmente).
  - Contas comuns de outro tamanho não contam como erro; depois de erros seguidos a espera dobra, com teto de 2 minutos, e a contagem zera com o tempo.
  - Saída rápida: o botão de calculadora no canto de qualquer tela volta ao disfarce na hora. No mapa web, "Sair rápido" (ou Esc) troca a página por um site neutro.
  - Código de coação (Minha conta): um segundo código que só faz a conta, sem abrir o app e sem contar como erro.
  - Emergência da calculadora travada: `190` e "=" (ou `180` e "=") abre o discador.
  - Esqueceu o código: não há recuperação (o aviso aparece na criação). Segurando a tecla C, ela entra com CPF e senha da conta já conectada no celular e cria um código novo, sem passar pelo tour.
- **Alertas** para o ponto aprovado mais próximo e para os contatos de confiança, sem duplicar em toques repetidos.
- **Modo offline** (issue #75): a última lista de pontos fica no aparelho e aparece sem internet, com o aviso "Sem conexão. Lista de pontos de …"; o mapa usa os pedaços (tiles) que a biblioteca do mapa já guardou das áreas vistas. Alerta enviado sem internet fica guardado ("O alerta ainda não saiu", com o 190 ao lado) e é reenviado com a mesma chave ao abrir o app, ao voltar para ele e a cada 15 s, também com a calculadora na tela. Só um alerta por vez, sem nome; some ao ser entregue, cancelado ou depois de 60 min.
- **Contatos de confiança** por código de convite com validade de 48 horas.
- **Estabelecimentos** se cadastram com CNPJ válido e só aparecem no mapa depois de aprovados por quem administra **e** de concluírem a **formação básica** (módulos curtos com perguntas, a um toque no início do ponto). O ponto ganha um selo no mapa; quando sai uma nova versão do protocolo, chega um push com prazo e, depois dele, o ponto sai do mapa até concluir a nova versão.
- **Quem atende no ponto** usa a conta do estabelecimento: não há contas individuais de funcionárias (issue #182). Os alertas, o código de segurança e a formação são da conta do ponto.
- **Credenciamento:** antes de aprovar, a equipe do projeto vê todos os dados do cadastro e marca os critérios (dados conferidos, horário, telefone, local reservado, visita, responsável ciente do protocolo). Cada decisão fica registrada com quem decidiu, quando, os critérios e o motivo da recusa, e o estabelecimento é avisado.
- Exclusão da conta pela própria pessoa.
- Sessão guardada no armazenamento seguro do aparelho.

Ainda não tem: notificação com o app fechado (precisa de servidor ou do plano pago do Firebase), localização em segundo plano e recuperação de senha sem ajuda da equipe.

## Telas

Capturas feitas no emulador Android (Pixel 6, Android 14) pelo workflow de gravação (`gravar=true`), seguindo [`maestro/demo.yaml`](maestro/demo.yaml) com as contas e o ponto de teste. O CPF de teste aparece desfocado.

**Vídeo 360:** [todas as funcionalidades](docs/telas/demo.mp4) (7 min, sem áudio).

### Primeiro acesso

| Boas-vindas | Quem vai usar | Estabelecimento |
|---|---|---|
| <img src="docs/telas/00a-tour-boas-vindas.png" width="200" alt="Tour do primeiro acesso"> | <img src="docs/telas/00b-tour-quem-usa.png" width="200" alt="Escolha entre usuária e estabelecimento"> | <img src="docs/telas/00c-tour-estabelecimento.png" width="200" alt="Tela do tour para estabelecimento"> |

### Estabelecimento: conta, formação e código de segurança

No celular do estabelecimento o app abre no Entrar: o mapa só aparece depois do login.

| Entrar | Criar conta | Termos |
|---|---|---|
| <img src="docs/telas/04a-entrar.png" width="200" alt="Entrar com CPF ou CNPJ e senha, Esqueceu a senha e Criar conta"> | <img src="docs/telas/04b-criar-conta-estabelecimento.png" width="200" alt="Criar conta do estabelecimento com CNPJ ou CPF e e-mail"> | <img src="docs/telas/04c-criar-conta-termos.png" width="200" alt="Caixa Li e concordo com os termos"> |

| Entrar preenchido | Início do ponto | Dados do ponto |
|---|---|---|
| <img src="docs/telas/04-entrar-como-estabelecimento.png" width="200" alt="Login do estabelecimento com documento de teste"> | <img src="docs/telas/05-meu-estabelecimento-formacao.png" width="200" alt="Formação em dia"> | <img src="docs/telas/10b1-dados-do-ponto.png" width="200" alt="Dados do ponto aprovado, CNPJ opcional"> |

| Início da formação |
|---|
| <img src="docs/telas/06-formacao-inicio.png" width="200" alt="As cinco fases com suas medalhas"> |

| Lição | Acerto | Erro |
|---|---|---|
| <img src="docs/telas/07-formacao-licao.png" width="200" alt="Lição com a medalha da fase"> | <img src="docs/telas/08-formacao-acerto.png" width="200" alt="Resposta certa"> | <img src="docs/telas/09-formacao-erro.png" width="200" alt="Resposta errada com a explicação"> |

| Concluída | Código de segurança |
|---|---|
| <img src="docs/telas/10-formacao-resultado.png" width="200" alt="Emblema mestre e as cinco medalhas"> | <img src="docs/telas/10a-codigo-de-seguranca.png" width="200" alt="Código que muda sozinho"> |

| Histórico de alertas | Sobre e transparência | Link inválido |
|---|---|---|
| <img src="docs/telas/10c-alertas-recebidos.png" width="200" alt="Histórico de alertas do ponto"> | <img src="docs/telas/10d-sobre-e-transparencia.png" width="200" alt="Versão, commit e permissões"> | <img src="docs/telas/10f-tela-nao-encontrada.png" width="200" alt="Tela não encontrada"> |

### Usuária: encontrar o ponto e pedir ajuda

| Entrar com CPF | Ponto com selo | Lista de pontos |
|---|---|---|
| <img src="docs/telas/12-entrar-com-cpf.png" width="200" alt="Login com CPF de teste"> | <img src="docs/telas/14-ponto-mais-proximo-com-selo.png" width="200" alt="Mapa com o ponto a 937 metros e o selo"> | <img src="docs/telas/14a-lista-de-pontos.png" width="200" alt="Pontos por distância, com filtros"> |

| Detalhes | Avaliar | Rota |
|---|---|---|
| <img src="docs/telas/15-detalhes-do-ponto.png" width="200" alt="Detalhes do ponto"> | <img src="docs/telas/15b-avaliacao-preenchida.png" width="200" alt="Avaliação com estrelas e comentário"> | <img src="docs/telas/16-rota-ate-o-ponto.png" width="200" alt="Rota passo a passo"> |

| Chegando | Confirmar o alerta | Emergência |
|---|---|---|
| <img src="docs/telas/17-chegando-ao-ponto.png" width="200" alt="Rota recalculada perto do ponto"> | <img src="docs/telas/18-confirmar-alerta.png" width="200" alt="Confirmação antes de enviar o alerta"> | <img src="docs/telas/19c-emergencia-190.png" width="200" alt="Confirmação antes de ligar para o 190"> |

| Minha conta | Contatos de confiança | Histórico de alertas |
|---|---|---|
| <img src="docs/telas/19-minha-conta.png" width="200" alt="Menu da conta em grupos"> | <img src="docs/telas/19a-contatos-de-confianca.png" width="200" alt="Convite para contato de confiança"> | <img src="docs/telas/19b-historico-de-alertas.png" width="200" alt="Alertas enviados e recebidos"> |

### Disfarce e modo escuro

| Crie um código | Código | Conferir | Entrar |
|---|---|---|---|
| <img src="docs/telas/01-proteja-o-app.png" width="200" alt="Tela para criar o código do disfarce"> | <img src="docs/telas/02-codigo-na-calculadora.png" width="200" alt="Código 2580 digitado"> | <img src="docs/telas/03-codigo-repetido.png" width="200" alt="Confirmação do código"> | <img src="docs/telas/03a-digite-para-entrar.png" width="200" alt="Calculadora pede o código para entrar"> |

| Calculadora | Desbloqueado | Modo escuro |
|---|---|---|
| <img src="docs/telas/20-disfarce-calculadora.png" width="200" alt="App aberto como calculadora"> | <img src="docs/telas/21-desbloqueado.png" width="200" alt="Mapa depois do código e igual"> | <img src="docs/telas/22-modo-escuro-mapa.png" width="200" alt="Mapa no modo escuro"> |


## Rodar em desenvolvimento

```bash
cd mobile
npm install
cp .env.example .env.local   # preencha com os valores do projeto Firebase
npx expo start
```

O app usa bibliotecas nativas (mapas, notificações, armazenamento seguro), então precisa de um **development build** (o Expo Go não serve).

Os mapas vêm do [OpenFreeMap](https://openfreemap.org) com dados do OpenStreetMap; a atribuição aparece no canto do mapa.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `EXPO_PUBLIC_FIREBASE_*` | Configuração do app web registrado no Firebase (console > Configurações do projeto) |

Os valores `EXPO_PUBLIC_FIREBASE_*` vão dentro do APK e não são senha: quem protege os dados são as regras do Firestore. Mesmo assim, não os coloque no repositório; use `.env.local` e os *secrets* do GitHub.

## Regras do Firestore

As regras ficam em `firebase/firestore.rules` e negam tudo por padrão. Toda mudança precisa passar nos testes:

```bash
npm run test:rules   # sobe o emulador do Firestore (precisa de Java 21)
```

Depois de aprovadas, publique com `npx firebase deploy --only firestore:rules` (ou cole no console). Os índices ficam em `firebase/firestore.indexes.json` (inclui o da rotina de retenção da API) e são publicados com `npx firebase deploy --only firestore:indexes`.

No primeiro provisionamento de produção, a pessoa operadora responsável deve criar uma conta pessoal com CPF válido e conceder o acesso inicial em `admins/{uid}` pelo console do Firebase. Depois disso, admins gerenciam os acessos pelo painel do app. Não use o CPF administrativo de teste nem senha padrão em produção. Admins entram pelo CPF da própria conta, sem login separado de equipe. Senhas esquecidas também são redefinidas pelo console (Authentication).

Um admin também pode convidar uma nova pessoa administradora pelo painel: o código de uso único fica ligado a um CPF válido, vence em 24 horas e é exibido apenas uma vez. A pessoa informa CPF e código no cadastro pessoal unificado e escolhe a própria senha; não há link oculto de ativação nem senha compartilhada.

Coleta em campo (issue #113): a estudante pode criar a conta pessoal pelo mesmo formulário e informar o código individual opcional enviado pela coordenação, ou resgatá-lo em **Minha conta → Outros acessos → Acessar como pesquisadora**. O código é de uso único, expira em sete dias e é consumido atomicamente com a concessão do acesso. Um admin também pode conceder ou retirar esse acesso em **Aprovar estabelecimentos → Pesquisadoras da coleta em campo**. Pesquisadora é um acesso da conta pessoal, não um terceiro tipo de cadastro. Os registros ficam em `mappedShops/` (nunca no mapa público); o cadastro com CNPJ já cria o login do ponto, com senha provisória.

Para criar uma conta administrativa de teste, inicie os emuladores Auth e Firestore com um projeto `demo-*`, defina `ADMIN_SEED_PASSWORD` somente no ambiente local e rode `npm run seed:admin:emulator` em `backend/`. O script recusa projetos de produção e não contém senha padrão.

## App no iPhone (web app)

O mesmo código gera uma versão web, publicada em https://ponto-helo-api.vercel.app/app/ junto com a API. No iPhone: abrir no Safari, tocar em Compartilhar e em **Adicionar à Tela de Início**. O app ganha ícone e abre em tela cheia, sem App Store.

- Funciona: tour, disfarce de calculadora, mapa (MapLibre servida pelo site), lista e "Em preparação", login, contatos, pedido de ajuda, conta, área do estabelecimento, formação e coleta em campo.
- Diferente do Android: sem notificação push com o app fechado (alertas aparecem com o app aberto), sem Keystore (sessão e dados ficam no armazenamento do navegador; em celular compartilhado, sair da conta) e o disfarce não troca o ícone da tela inicial.
- Arquivos só da web: `*.web.ts(x)` (mapa, Firebase, push) e `src/shared/web/secureStore.ts` (no lugar do `expo-secure-store`, via `metro.config.js`).

Gerar e publicar (precisa das `EXPO_PUBLIC_FIREBASE_*` do app web do Firebase):

```bash
../backend/scripts/buildWebApp.sh && (cd ../backend && vercel deploy --prod)
```

O CI confere a cada PR que a versão web continua gerando. O build nativo de iOS (`ios.bundleIdentifier` em `app.config.ts`) fica pronto para quando houver conta Apple Developer: `eas build --platform ios`.

## Gerar o APK

| Forma | Como |
|---|---|
| GitHub Actions | Workflow **App Android (APK de teste)**: roda em cada PR que mexe em `mobile/` ou manualmente em Actions > Run workflow. O APK fica nos artefatos da execução por 14 dias. |
| EAS na nuvem | `npm run build:apk` (gasta 1 dos 15 builds gratuitos do mês) |
| No computador | `npm run build:apk:local` (precisa de Android SDK e Java 17) |

O workflow lê a configuração dos *secrets* do repositório com os mesmos nomes da tabela acima. O APK de PR é assinado com a chave de debug e serve **só para testes**. O da `main` e das tags sai com a chave do projeto quando os secrets `ANDROID_KEYSTORE_*` existem (como criar: `docs/operacao.md`); sem eles, também sai com a de debug e a execução avisa. A versão de loja usa a chave guardada no EAS.

O APK de teste mais recente fica sempre em https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/download/apk-latest/ponto-helo.apk (atualizado a cada push na `main`).

Também dá para enviar o APK ao [Appetize.io](https://appetize.io) ou usar um emulador do Android Studio.

**Nome e ícone no celular (issue #139):** Configurações, notificações e pedidos de permissão mostram sempre "Calculadora", com ícone neutro, porque o Android não deixa mudar esse nome com o app instalado. Na lista de apps, o celular do estabelecimento e da equipe mostra "Ponto Helô" (`plugins/withNeutralLauncher.js` e `modules/launcher-name`). Quem atualizar de um APK antigo pode precisar pôr o ícone de novo na tela inicial.

## Checagens

```bash
npm run typecheck
npm test
npm run test:rules
npm run doctor
```

## Estrutura do código

O código é organizado por funcionalidade. Cada pasta em `src/features/` tem as mesmas camadas, só com o que precisa:

```
src/app/           rotas do Expo Router (o nome do arquivo é a URL); só montam componentes e hooks das funcionalidades
src/features/
  auth/            entrar com CPF ou CNPJ, criar conta por tipo (accountTypes), confirmação do e-mail do estabelecimento, sessão e perfil (AuthProvider)
  account/         Minha conta: menu, sair e excluir a conta
  disguise/        calculadora do disfarce, criação e troca do código (máquina de estados)
  onboarding/      tour do primeiro acesso e porta de entrada (tour, código, calculadora ou app direto)
  emergency/       botão do 190
  map/             mapa (Google ou OpenStreetMap), localização da pessoa, painel e ponto mais próximo
  points/          pontos de acolhimento aprovados (API com reserva no Firestore)
  guidance/        modo GPS até o ponto: rota, progresso e recálculo
  alerts/          pedido de ajuda, trajeto em lotes e alertas recebidos
  contacts/        contatos de confiança por convite
  reviews/         avaliação de um ponto
  partner/         cadastro do estabelecimento
  training/        formação básica dos pontos: situação, passo a passo, selo e regra de visibilidade no mapa
  admin/           aprovação de estabelecimentos com critérios de credenciamento e registro da decisão
  notifications/   registro do aparelho para push
  about/           Sobre e transparência
src/shared/        o que várias funcionalidades usam: Firebase, cliente da API, GPS único, mapas externos,
                   tema, botões e campos, acessibilidade, configuração do build
```

Dentro de cada funcionalidade:

- `domain/`: regras puras e tipos, sem React nem Firebase (as mais testadas);
- `data/`: repositórios (interface + implementação no Firestore ou na API);
- `hooks/`: estado da tela, que fala com os repositórios;
- `components/`: interface;
- `__tests__/`: testes da funcionalidade.

As telas dependem de hooks, os hooks dependem das interfaces dos repositórios (que podem ser trocadas nos testes) e `domain/` não importa nada do app. Os imports usam o atalho `@/` para `src/` (configurado no `tsconfig.json`).

Cores, espaçamentos e tamanhos ficam em `src/shared/ui/theme.ts`; os componentes não usam cores soltas. Um teste confere o contraste mínimo de 4,5:1 de cada par de cores nos dois temas, e outro confere que os botões têm altura mínima, não cortam o texto e têm nome acessível igual ao texto.

## Pedido de ajuda e notificações

1. O botão "Avisar ponto e contatos" chama a API (`POST /api/alerts`), que valida a localização e envia push.
2. Se a API não responder, o app grava direto no Firestore (as regras continuam valendo).
3. Depois do alerta, o trajeto é compartilhado por 30 minutos com o app aberto, em lotes (`POST /api/locations`).
4. O push só funciona no APK gerado com o `google-services.json` (secret `GOOGLE_SERVICES_JSON` no GitHub).

O roteiro `maestro/demo.yaml` grava o tour de usabilidade usado nas capturas e no vídeo (variáveis `CPF`, `SENHA`, `PARTNER_CPF` e `PARTNER_SENHA`).

Cobertura de testes: `npm run test:coverage` (o número aparece também no resumo do workflow).
