<div align="center">

<img src="docs/social-preview.png" alt="Ponto Helô: rede de comércios de bairro que acolhem mulheres em situação de risco" width="720">

# Ponto Helô — Mapeando Proteção

**Rede de comércios de bairro que acolhem mulheres em situação de risco.**

[![CI e APK](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml/badge.svg)](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml)
[![Cobertura do app](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/pibicjrlu2026-byte/ponto-Hel-/badges/coverage-app.json)](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml)
[![Cobertura da API](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/pibicjrlu2026-byte/ponto-Hel-/badges/coverage-api.json)](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml)
[![API](https://img.shields.io/website?url=https%3A%2F%2Fponto-helo-api.vercel.app%2Fapi%2Fhealth&label=API&up_message=online&down_message=fora)](https://ponto-helo-api.vercel.app/api/health)
[![Licença](https://img.shields.io/badge/licen%C3%A7a-todos%20os%20direitos%20reservados-lightgrey)](LICENSE)
![Plataforma](https://img.shields.io/badge/plataforma-Android-3DDC84?logo=android&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo)

[**Baixar o APK de teste**](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/download/apk-latest/ponto-helo.apk) ·
[Releases](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases) ·
[Wiki](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki) ·
[API](https://ponto-helo-api.vercel.app/api/points) ·
[Instagram](https://www.instagram.com/ponto_helo/)

</div>

Cada estabelecimento credenciado recebe o selo **"Ponto de Acolhimento"** e aparece num mapa no celular, para que a mulher encontre o apoio mais próximo. O projeto começou na parte alta de Maceió (AL) e foi desenhado para ser levado a outros territórios. Estudantes da rede pública fazem o mapeamento em campo e a validação dos dados.

É um projeto de **iniciação científica júnior (PIBIC Jr)** com fomento da **FAPEAL** (Fundação de Amparo à Pesquisa do Estado de Alagoas).

> **Status:** protótipo em teste. **Não use em situações reais de emergência:** em perigo, ligue **190**.

## O app

<div align="center">
<img src="mobile/docs/telas/demo.gif" alt="Animação: a pessoa se aproxima do ponto de acolhimento no mapa e depois desbloqueia o app pela calculadora de disfarce" width="260">
</div>

| Disfarce | Mapa e ponto mais próximo | Calculadora |
|---|---|---|
| <img src="mobile/docs/telas/01-proteja-o-app.png" width="200" alt="Tela de criação do código do disfarce"> | <img src="mobile/docs/telas/05-ponto-mais-proximo.png" width="200" alt="Mapa com a linha até o ponto mais próximo"> | <img src="mobile/docs/telas/08-disfarce-calculadora.png" width="200" alt="App disfarçado de calculadora"> |

Vídeo completo (3 min): [login com CPF e acompanhamento até um ponto](mobile/docs/telas/demo-login-e-rastreio.mp4). Mais telas em [`mobile/docs/telas`](mobile/docs/telas).

- **Mapa público** dos pontos aprovados, sem login, com a linha até o mais próximo. Google Maps quando o build tem a chave; OpenStreetMap sem ela.
- **Pedido de ajuda** ao ponto mais próximo e aos contatos de confiança, validado no servidor, com notificação push e trajeto compartilhado por 30 minutos.
- **Modo disfarce**: o app abre como calculadora e só mostra o mapa com o código.
- **Login com CPF e senha**, com consentimento registrado (LGPD).

## Estrutura

| Pasta | O que é | Tecnologia |
|---|---|---|
| [`mobile/`](mobile) | App Android | TypeScript, React Native, Expo SDK 58 |
| [`backend/`](backend) | API ([ponto-helo-api.vercel.app](https://ponto-helo-api.vercel.app/api/health)) | TypeScript, Vercel Functions, Firebase Admin, FCM |
| [`web/`](web) | Protótipo web original (legado, não mantido) | React, Vite, Supabase |
| [`database/`](database) | Banco PostgreSQL de escala e analytics, um diretório por entidade (rodando no Neon, ainda não usado pelo app) | PostgreSQL 18, PostGIS, pgvector |
| [`docs/`](docs) | Imagem de divulgação | — |

### Arquitetura

O código é organizado por funcionalidade. Cada uma guarda suas regras puras, o acesso a dados atrás de uma interface e, no app, seus hooks e componentes. Telas e rotas HTTP só compõem as peças.

```
mobile/src/
  app/                  telas do Expo Router (finas)
  features/<nome>/      auth, account, disguise, map, points, guidance, alerts,
    domain/             contacts, reviews, partner, admin, emergency, notifications
    data/               repositórios (Firestore, API) atrás de interfaces
    hooks/  components/
  shared/               cliente Firebase, cliente da API, localização, tema, acessibilidade

backend/
  api/                  rotas da Vercel (finas)
  src/modules/<nome>/   account, alerts, devices, locations, points, route
                        regras, portas, casos de uso e infra/ (Firestore, FCM, OSRM)
  src/shared/           geo, http, limite de requisições, Firebase Admin
  src/app/              composição, mapa de erros, limites por rota

database/esquema/
  base/                 extensões, tipos, utilitários, permissões de schema
  entidades/<nome>/     tabelas, índices, funções, gatilhos, RLS e permissões
```

As regras de negócio (CPF, código do disfarce, rota, distância, validação de GPS, lotes de localização) ficam nas pastas `domain/` de cada funcionalidade, sem dependência de Firebase ou React, e são as mais testadas. O mapa é uma interface com duas implementações (Google e OpenStreetMap), e a API depende de portas (`ports.ts`) implementadas pelo Firebase e por um banco em memória nos testes.

## Baixar e testar

1. Baixe o [APK de teste](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/download/apk-latest/ponto-helo.apk) (gerado a cada mudança na `main`) ou uma versão em [Releases](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases).
2. No Android, permita instalar apps desta origem e abra o arquivo.
3. Crie o código do disfarce e use o mapa. Para pedir ajuda, crie uma conta com CPF.

Para desenvolver: [`mobile/README.md`](mobile/README.md) e [`backend/README.md`](backend/README.md).

## Pipeline

O workflow [CI e APK](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml) roda a cada PR e a cada push na `main`:

1. **App:** tipos, testes com cobertura e regras do Firestore no emulador.
2. **API:** tipos e testes com cobertura.
3. **Cobertura:** a porcentagem aparece no resumo de cada execução e nos selos acima.
4. **APK:** gerado e publicado na release fixa [`apk-latest`](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/tag/apk-latest). Tags `v*` criam uma release versionada.

## Objetivos

Validar um MVP que identifique, credencie e conecte comércios locais numa rede de proteção contra a violência de gênero. Para isso, o projeto pretende:

1. Mapear e georreferenciar comércios com perfil para o acolhimento.
2. Definir critérios de credenciamento e o selo.
3. Montar um banco de dados territorial confiável.
4. Oferecer consulta pública dos pontos num mapa.
5. Formar estudantes para coletar e validar os dados.
6. Testar a usabilidade com a comunidade e os comerciantes.
7. Medir o impacto inicial da rede.
8. Deixar um modelo pronto para replicação.

**Metas:** 30 a 50 comércios credenciados, 100 a 300 usuárias em teste e um modelo de negócio validado (Business Model Canvas e Lean Startup).

## Conquistas e eventos

- **2º lugar no Ideathon Meninas na Ciência**, com média final 8,35.
- **Stand na SINPETE** ([@sinpeteoficial](https://www.instagram.com/sinpeteoficial/)), onde a equipe apresentou o projeto, trocou experiências e conheceu outras iniciativas.

## Equipe

| Estudante | Área de atuação |
|---|---|
| Alex Yara A. S. | Não definido |
| Paulo Ricardo A. S. | Não definido |
| Erick Emanoel O. | Não definido |
| Gustavo Henrique C. S. | Não definido |
| Jonathan A. S. | Não definido |
| Klarissy Bianca L. S. | Não definido |
| Maria Yara S. A. | Não definido |
| Nicole Gabrielly R. M. (Mike) | Não definido |
| Samara Dany A. S. | Não definido |
| Yasmin Esther F. L. | Não definido |

## Direitos autorais

© 2026 Equipe Ponto Helô — PIBIC Jr / FAPEAL. **Todos os direitos reservados.** O código está público para transparência e avaliação acadêmica; uso, cópia ou redistribuição dependem de autorização. Veja [LICENSE](LICENSE).
