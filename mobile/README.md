# Ponto Helô — app Android

App mobile do Ponto Helô em React Native com Expo (SDK 58), com login e dados no Firebase (Authentication + Cloud Firestore, região São Paulo).

Plano completo: issues #52, #79 e #80 e a página [Publicação no Android](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Publica%C3%A7%C3%A3o-no-Android) da wiki.

## O que já funciona

- **Mapa público** com os pontos aprovados, sem login: Google Maps quando o build tem `GOOGLE_MAPS_ANDROID_KEY`, OpenStreetMap (MapLibre) sem chave.
- Localização só em primeiro plano, pedida uma vez e com orientação quando negada.
- Ponto mais próximo com distância, linha até ele no mapa e acompanhamento enquanto a pessoa anda (só com o app aberto). **"Me leve até lá"** liga o modo GPS: rota a pé pelas ruas desenhada no mapa, próxima virada em destaque, quanto falta, recálculo quando a pessoa sai do caminho e aviso de chegada. Sem internet, a rota vira linha reta. Também dá para abrir em outro app de mapas.
- Botão de emergência com confirmação antes de abrir o discador no 190.
- **Login com CPF e senha.** O CPF é conferido pelos dígitos verificadores e não fica gravado em texto puro; cada CPF tem uma única conta.
- **Modo disfarce** obrigatório no primeiro acesso: o app abre como calculadora e volta a se travar quando sai da tela. O código é criado na própria calculadora, com 4 a 12 teclas: vale número repetido, em sequência e conta (ex.: `1111`, `12+12`, `7×7`). Para abrir, digita o código e toca em "=" (a conta aparece normalmente).
- **Alertas** para o ponto aprovado mais próximo e para os contatos de confiança, sem duplicar em toques repetidos.
- **Contatos de confiança** por código de convite com validade de 48 horas.
- **Estabelecimentos** se cadastram com CNPJ válido e só aparecem no mapa depois de aprovados por quem administra.
- Exclusão da conta pela própria pessoa.
- Sessão guardada no armazenamento seguro do aparelho.

Ainda não tem: notificação com o app fechado (precisa de servidor ou do plano pago do Firebase), localização em segundo plano e recuperação de senha sem ajuda da equipe.

## Telas

Capturas feitas no emulador Android (Pixel 6, Android 14) pelo workflow de gravação, com a conta e o ponto de teste. O CPF e a senha de teste aparecem borrados.

**Vídeo:** [login com CPF e acompanhamento até um ponto de apoio](docs/telas/demo-login-e-rastreio.mp4) (3 min, sem áudio).

| Disfarce no primeiro acesso | Mapa público, sem login | Entrar com CPF |
|---|---|---|
| <img src="docs/telas/01-proteja-o-app.png" width="220" alt="Tela para criar o código secreto do disfarce"> | <img src="docs/telas/02-mapa-publico.png" width="220" alt="Mapa com a pessoa, o ponto de demonstração e a linha até ele"> | <img src="docs/telas/03-entrar-com-cpf.png" width="220" alt="Tela de login com campos de CPF e senha"> |

| Login feito | Ponto mais próximo | Chegando ao ponto |
|---|---|---|
| <img src="docs/telas/04-login-feito.png" width="220" alt="Confirmação de login"> | <img src="docs/telas/05-ponto-mais-proximo.png" width="220" alt="Mapa logado com o ponto a 937 metros"> | <img src="docs/telas/06-chegando-ao-ponto.png" width="220" alt="Mapa com o ponto a 211 metros depois de andar"> |

| Minha conta | Volta disfarçado de calculadora | Desbloqueado pelo código |
|---|---|---|
| <img src="docs/telas/07-minha-conta.png" width="220" alt="Tela da conta com alertas, contatos e código do disfarce"> | <img src="docs/telas/08-disfarce-calculadora.png" width="220" alt="Calculadora que esconde o app"> | <img src="docs/telas/09-desbloqueado.png" width="220" alt="Mapa depois de digitar o código e igual"> |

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

Depois de aprovadas, publique com `npx firebase deploy --only firestore:rules` (ou cole no console).

Para dar acesso de aprovação a alguém, crie no console o documento `admins/{uid}` com o UID da conta. Senhas esquecidas também são redefinidas pelo console (Authentication).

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

```
src/app/        telas (rotas do Expo Router), só montam a interface
src/ui/         componentes, hooks, tema e mapa (ui/map: Google e OpenStreetMap atrás da mesma interface)
src/services/   casos de uso do app: pedido de ajuda, trajeto em lotes, push, configuração
src/data/       acesso a dados: Firebase (Auth, Firestore) e cliente da API (data/api.ts)
src/domain/     regras puras: CPF, código do disfarce, rota e progresso, distância, lotes de GPS, modelos do banco (domain/models.ts)
```

As dependências apontam para dentro: `domain` não importa nada do app; `data` e `services` não importam telas.

## Pedido de ajuda e notificações

1. O botão "Avisar ponto e contatos" chama a API (`POST /api/alerts`), que valida a localização e envia push.
2. Se a API não responder, o app grava direto no Firestore (as regras continuam valendo).
3. Depois do alerta, o trajeto é compartilhado por 30 minutos com o app aberto, em lotes (`POST /api/locations`).
4. O push só funciona no APK gerado com o `google-services.json` (secret `GOOGLE_SERVICES_JSON` no GitHub).

Cobertura de testes: `npm run test:coverage` (o número aparece também no resumo do workflow).
