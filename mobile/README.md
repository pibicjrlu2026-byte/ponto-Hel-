# Ponto Helô — app Android

App mobile do Ponto Helô em React Native com Expo (SDK 58), com login e dados no Firebase (Authentication + Cloud Firestore, região São Paulo).

Plano completo: issues #52, #79 e #80 e a página [Publicação no Android](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Publica%C3%A7%C3%A3o-no-Android) da wiki.

## O que já funciona

- **Mapa público** com os pontos aprovados, sem login: Google Maps quando o build tem `GOOGLE_MAPS_ANDROID_KEY`, OpenStreetMap (MapLibre) sem chave.
- Localização só em primeiro plano, pedida uma vez e com orientação quando negada.
- Ponto mais próximo com distância, linha até ele no mapa e acompanhamento enquanto a pessoa anda (só com o app aberto). **"Me leve até lá"** liga o modo GPS: rota a pé pelas ruas desenhada no mapa, próxima virada em destaque, quanto falta, recálculo quando a pessoa sai do caminho e aviso de chegada. Sem internet, a rota vira linha reta. Também dá para abrir em outro app de mapas.
- Botão de emergência com confirmação antes de abrir o discador no 190.
- **Login com CPF e senha.** O CPF é conferido pelos dígitos verificadores e não fica gravado em texto puro; cada CPF tem uma única conta.
- **Primeiro acesso, sem conta:** um tour curto pergunta quem vai usar o celular. O estabelecimento abre o app direto, sem código nem disfarce; a usuária segue para criar o código. Se uma conta de usuária entra num celular marcado como estabelecimento, o disfarce liga na hora. Só o celular do estabelecimento pode refazer o tour (Minha conta, sem login).
- **Modo disfarce** obrigatório para a usuária: o app abre como calculadora e volta a se travar quando sai da tela. O código é criado na própria calculadora, com 4 a 12 teclas: vale número repetido, em sequência e conta (ex.: `1111`, `12+12`, `7×7`). Para abrir, digita o código e toca em "=" (a conta aparece normalmente).
- **Alertas** para o ponto aprovado mais próximo e para os contatos de confiança, sem duplicar em toques repetidos.
- **Contatos de confiança** por código de convite com validade de 48 horas.
- **Estabelecimentos** se cadastram com CNPJ válido e só aparecem no mapa depois de aprovados por quem administra **e** de concluírem a **formação básica** (módulos curtos com perguntas, em Meu estabelecimento > Formação). O ponto ganha um selo no mapa; quando sai uma nova versão do protocolo, chega um push com prazo e, depois dele, o ponto sai do mapa até concluir a nova versão.
- **Equipe do ponto:** a dona convida funcionárias com um código (vale 48 h). Cada pessoa da equipe recebe os alertas do ponto no próprio celular e faz a própria formação; o selo exige ao menos uma pessoa do ponto com a formação em dia. A dona remove quem sai.
- **Credenciamento:** antes de aprovar, a equipe do projeto vê todos os dados do cadastro e marca os critérios (dados conferidos, horário, telefone, local reservado, visita, responsável ciente do protocolo). Cada decisão fica registrada com quem decidiu, quando, os critérios e o motivo da recusa, e o estabelecimento é avisado.
- Exclusão da conta pela própria pessoa.
- Sessão guardada no armazenamento seguro do aparelho.

Ainda não tem: notificação com o app fechado (precisa de servidor ou do plano pago do Firebase), localização em segundo plano e recuperação de senha sem ajuda da equipe.

## Telas

Capturas feitas no emulador Android (Pixel 6, Android 14) pelo workflow de gravação (`gravar=true`), seguindo [`maestro/demo.yaml`](maestro/demo.yaml) com as contas e o ponto de teste. O CPF de teste aparece desfocado.

**Vídeo:** [tour completo](docs/telas/demo.mp4) (5 min, sem áudio).

### Estabelecimento: formação básica

| Entrar como estabelecimento | Meu estabelecimento | Início da formação |
|---|---|---|
| <img src="docs/telas/04-entrar-como-estabelecimento.png" width="200" alt="Login do estabelecimento com CPF desfocado"> | <img src="docs/telas/05-meu-estabelecimento-formacao.png" width="200" alt="Aviso de que o ponto só aparece no mapa depois da formação"> | <img src="docs/telas/06-formacao-inicio.png" width="200" alt="Apresentação dos 5 módulos"> |

| Módulo | Conteúdo | Perguntas |
|---|---|---|
| <img src="docs/telas/07-formacao-modulo.png" width="200" alt="Abertura do módulo Acolher sem julgar"> | <img src="docs/telas/08-formacao-conteudo.png" width="200" alt="Texto do módulo"> | <img src="docs/telas/09-formacao-perguntas.png" width="200" alt="Perguntas de múltipla escolha"> |

| Formação concluída |
|---|
| <img src="docs/telas/10-formacao-resultado.png" width="200" alt="Formação concluída com selo em dia, versão 1"> |

### Usuária: encontrar o ponto e pedir ajuda

| Entrar com CPF | Login feito | Ponto mais próximo com selo |
|---|---|---|
| <img src="docs/telas/12-entrar-com-cpf.png" width="200" alt="Login com CPF desfocado"> | <img src="docs/telas/13-login-feito.png" width="200" alt="Confirmação de login"> | <img src="docs/telas/14-ponto-mais-proximo-com-selo.png" width="200" alt="Mapa com o ponto a 937 metros e o selo"> |

| Detalhes do ponto | Rota até o ponto | Chegando ao ponto |
|---|---|---|
| <img src="docs/telas/15-detalhes-do-ponto.png" width="200" alt="Detalhes do ponto"> | <img src="docs/telas/16-rota-ate-o-ponto.png" width="200" alt="Rota passo a passo"> | <img src="docs/telas/17-chegando-ao-ponto.png" width="200" alt="Rota recalculada perto do ponto"> |

| Confirmar alerta | Minha conta |
|---|---|
| <img src="docs/telas/18-confirmar-alerta.png" width="200" alt="Confirmação antes de enviar o alerta"> | <img src="docs/telas/19-minha-conta.png" width="200" alt="Tela da conta"> |

### Disfarce

| Primeiro acesso | Código na calculadora | Conferir o código |
|---|---|---|
| <img src="docs/telas/01-proteja-o-app.png" width="200" alt="Tela para criar o código do disfarce"> | <img src="docs/telas/02-codigo-na-calculadora.png" width="200" alt="Código 2580 digitado"> | <img src="docs/telas/03-confira-o-codigo.png" width="200" alt="Confirmação do código"> |

| Calculadora | Desbloqueado |
|---|---|
| <img src="docs/telas/20-disfarce-calculadora.png" width="200" alt="App aberto como calculadora"> | <img src="docs/telas/21-desbloqueado.png" width="200" alt="Mapa depois do código e igual"> |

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

Para dar acesso de aprovação a alguém, crie no console o documento `admins/{uid}` com o UID da conta. Senhas esquecidas também são redefinidas pelo console (Authentication).

Coleta em campo (issue #113): a estudante entra com conta de usuária e toca em **Minha conta → Sou pesquisadora do projeto → Pedir acesso**. Um admin libera em **Aprovar estabelecimentos → Pesquisadoras da coleta em campo**. Os registros ficam em `mappedShops/` (nunca no mapa público) e os convites para o comércio em `shopInvites/`.

## Gerar o APK

| Forma | Como |
|---|---|
| GitHub Actions | Workflow **App Android (APK de teste)**: roda em cada PR que mexe em `mobile/` ou manualmente em Actions > Run workflow. O APK fica nos artefatos da execução por 14 dias. |
| EAS na nuvem | `npm run build:apk` (gasta 1 dos 15 builds gratuitos do mês) |
| No computador | `npm run build:apk:local` (precisa de Android SDK e Java 17) |

O workflow lê a configuração dos *secrets* do repositório com os mesmos nomes da tabela acima. O APK do workflow é assinado com a chave de debug e serve **só para testes**; a versão de loja usa a chave guardada no EAS.

O APK de teste mais recente fica sempre em https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/download/apk-latest/ponto-helo.apk (atualizado a cada push na `main`).

Também dá para enviar o APK ao [Appetize.io](https://appetize.io) ou usar um emulador do Android Studio.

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
  auth/            login único com CPF (usuária ou estabelecimento), sessão e perfil (AuthProvider)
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
  team/            equipe do ponto: convite da dona, entrada com código, remoção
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
