# Ponto Helô — app Android

App mobile do Ponto Helô em React Native com Expo (SDK 58). Esta primeira versão mostra os pontos de acolhimento aprovados num mapa do Google, indica o mais próximo, abre a rota a pé no app Google Maps e tem o botão de emergência que liga para o 190 após confirmação.

Plano completo: issues #52, #79 e #80 e a página [Publicação no Android](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Publica%C3%A7%C3%A3o-no-Android) da wiki.

## O que já funciona

- Mapa (`react-native-maps` + Google Maps) com os pontos aprovados.
- Localização em primeiro plano, pedida uma vez só e com orientação quando negada.
- Cartão do ponto mais próximo com distância e botão "Me leve até lá".
- Botão de emergência com confirmação antes de abrir o discador no 190.
- Trava contra toques repetidos em todos os botões de ação.

Ainda não tem: login, alertas para parceiros e contatos, notificações, modo disfarce e localização em segundo plano. Esses itens dependem das correções de segurança abertas nas issues.

## Rodar em desenvolvimento

```bash
cd mobile
npm install
cp .env.example .env.local   # preencha as chaves
npx expo start
```

Como o app usa chave própria do Google Maps, ele precisa de um **development build** (o Expo Go não serve). Gere uma vez com `eas build --profile development --platform android` e instale o APK no celular.

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Chave pública do Supabase |
| `GOOGLE_MAPS_ANDROID_KEY` | Chave do Maps SDK for Android, restrita ao pacote e às SHA-1 do app |

Na nuvem, cadastre com `eas env:create` em cada ambiente (`development`, `preview`, `production`). Nunca coloque chaves no repositório.

O mapa lê os pontos pela função `get_public_points`, criada em `supabase/migrations/20261207000000_get_public_points.sql`. Rode essa migração no Supabase antes de testar.

## Gerar o APK (sem loja)

| Comando | Resultado |
|---|---|
| `npm run build:apk` | APK pelo EAS na nuvem (gasta 1 dos 15 builds gratuitos do mês) |
| `npm run build:apk:local` | APK no próprio computador, sem gastar cota (precisa de Android SDK e Java 17) |

Antes do primeiro build: `npx eas-cli@latest login` e `npx eas-cli@latest init` com a conta Expo da equipe.

Para distribuir: publique o APK no GitHub Releases ou no Firebase App Distribution e compartilhe o link pelos canais oficiais. Oriente a usuária a apagar o arquivo `.apk` e desligar "instalar apps desconhecidos" depois de instalar.

Guarde uma cópia da chave de assinatura (`eas credentials`). Sem ela não é possível atualizar o app.

## Checagens

```bash
npm run typecheck
npm test
npm run doctor
```
