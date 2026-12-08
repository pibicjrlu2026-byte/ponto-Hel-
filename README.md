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
[**Mapa na web**](https://ponto-helo-api.vercel.app/) ·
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
<img src="mobile/docs/telas/demo.gif" alt="Sequência: o estabelecimento conclui a formação, o ponto aparece no mapa com o selo, a pessoa segue a rota até ele e o app volta a ser uma calculadora" width="260">
</div>

Vídeo completo (5 min, sem áudio): [tour gravado no emulador](mobile/docs/telas/demo.mp4). Todas as telas em [`mobile/docs/telas`](mobile/docs/telas). Os prints e o vídeo saem do workflow de CI (`gravar=true`), que roda o roteiro [`mobile/maestro/demo.yaml`](mobile/maestro/demo.yaml) num emulador Android com contas de teste.

### Histórias de usuário em telas

**1. Estabelecimento faz a formação básica.** *Como estabelecimento, quero concluir o protocolo de acolhimento para meu ponto aparecer no mapa.* Um cadastro aprovado continua fora do mapa até a formação ser concluída. São 5 módulos curtos com perguntas, e a nota é calculada no servidor (o app nunca recebe o gabarito). Ao passar, o ponto ganha o selo **"formação em dia"**. Quando sai uma versão nova do protocolo, o estabelecimento recebe uma notificação e um prazo para se atualizar; se o prazo vencer, o ponto sai do mapa. Cada passo fica registrado com data, versão e nota.

| Meu estabelecimento | Módulo | Perguntas | Formação concluída |
|---|---|---|---|
| <img src="mobile/docs/telas/05-meu-estabelecimento-formacao.png" width="180" alt="Meu estabelecimento avisando que o ponto só aparece no mapa depois da formação"> | <img src="mobile/docs/telas/08-formacao-conteudo.png" width="180" alt="Texto do módulo Acolher sem julgar"> | <img src="mobile/docs/telas/09-formacao-perguntas.png" width="180" alt="Perguntas de múltipla escolha do módulo"> | <img src="mobile/docs/telas/10-formacao-resultado.png" width="180" alt="Formação concluída com o selo em dia, versão 1"> |

**2. Usuária encontra o ponto mais próximo.** *Como usuária, quero ver o ponto de acolhimento mais próximo e ir até ele.* O mapa mostra só os pontos com formação em dia, com o selo, a distância e uma rota a pé que se recalcula se ela sair do caminho.

| Ponto com selo | Detalhes | Rota | Chegando |
|---|---|---|---|
| <img src="mobile/docs/telas/14-ponto-mais-proximo-com-selo.png" width="180" alt="Mapa com o ponto mais próximo a 937 metros e o selo formação em dia"> | <img src="mobile/docs/telas/15-detalhes-do-ponto.png" width="180" alt="Detalhes do ponto"> | <img src="mobile/docs/telas/16-rota-ate-o-ponto.png" width="180" alt="Rota passo a passo até o ponto"> | <img src="mobile/docs/telas/17-chegando-ao-ponto.png" width="180" alt="Ponto a 125 metros"> |

**3. Usuária pede ajuda.** *Como usuária, quero avisar o ponto e meus contatos com um toque.* O app confirma antes de enviar e manda a localização ao ponto mais próximo e aos contatos de confiança. O botão do 190 fica sempre visível.

| Entrar com CPF | Confirmar o alerta | Minha conta |
|---|---|---|
| <img src="mobile/docs/telas/12-entrar-com-cpf.png" width="180" alt="Tela de login com CPF desfocado e senha"> | <img src="mobile/docs/telas/18-confirmar-alerta.png" width="180" alt="Confirmação antes de enviar o alerta ao ponto"> | <img src="mobile/docs/telas/19-minha-conta.png" width="180" alt="Minha conta com alertas, contatos, disfarce e exclusão da conta"> |

**4. Usuária esconde o app.** *Como usuária, quero que o app pareça uma calculadora para ninguém saber que eu o uso.* No primeiro acesso, um tour pergunta quem vai usar o celular; o estabelecimento abre o app direto, sem disfarce. A usuária cria o código na própria calculadora e o confere antes de salvar. Depois, o app abre como calculadora e só mostra o mapa com o código seguido de "=".

| Criar o código | Conferir | Calculadora | Desbloqueado |
|---|---|---|---|
| <img src="mobile/docs/telas/02-codigo-na-calculadora.png" width="180" alt="Código 2580 digitado na calculadora"> | <img src="mobile/docs/telas/03-confira-o-codigo.png" width="180" alt="Confirmação do código antes de salvar"> | <img src="mobile/docs/telas/20-disfarce-calculadora.png" width="180" alt="App aberto como calculadora"> | <img src="mobile/docs/telas/21-desbloqueado.png" width="180" alt="Mapa depois de digitar o código e igual"> |

Histórias completas, com critérios de aceite: [wiki › Histórias de Usuário](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Hist%C3%B3rias-de-Usu%C3%A1rio).

- **Mapa público** dos pontos aprovados e com formação em dia, sem login, com a linha até o mais próximo. Google Maps quando o build tem a chave; OpenStreetMap sem ela.
- **Mapa na web** ([ponto-helo-api.vercel.app](https://ponto-helo-api.vercel.app/)), sem instalar o app: lista e mapa dos mesmos pontos, ordenados pela distância se a visitante permitir a localização (calculada só no aparelho), com "Como chegar" e o link do APK.
- **Pedido de ajuda** ao ponto mais próximo e aos contatos de confiança, validado no servidor, com notificação push e trajeto compartilhado por 30 minutos.
- **Modo disfarce** (só para a usuária): o app abre como calculadora e só mostra o mapa com o código.
- **Emblemas da formação**: uma medalha por fase e o emblema mestre "Ponto de Apoio Certificado", nos temas claro e escuro.
- **Login com CPF e senha**, com consentimento registrado (LGPD).
- **Formação dos pontos de apoio**: protocolo de acolhimento em módulos, nota calculada no servidor, selo no mapa, prazo para atualizar a cada nova versão e registro auditável de cada passo.

## Estrutura

| Pasta | O que é | Tecnologia |
|---|---|---|
| [`mobile/`](mobile) | App Android | TypeScript, React Native, Expo SDK 58 |
| [`backend/`](backend) | API ([ponto-helo-api.vercel.app](https://ponto-helo-api.vercel.app/api/health)) e mapa público na web (`backend/public/`) | TypeScript, Vercel Functions, Firebase Admin, FCM; página em JavaScript puro com MapLibre |
| [`database/`](database) | Banco PostgreSQL de escala e analytics, um diretório por entidade (rodando no Neon, ainda não usado pelo app) | PostgreSQL 18, PostGIS, pgvector |
| [`docs/`](docs) | [LGPD e resposta a incidentes](docs/lgpd.md), [operação e segredos](docs/operacao.md), [metas de desempenho](docs/desempenho.md), imagem de divulgação e prints do mapa na web | — |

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
  src/modules/<nome>/   account, alerts, devices, locations, points, route, training, retention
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
3. No tour, escolha quem usa o celular. Usuária: crie o código do disfarce e use o mapa. Para pedir ajuda, crie uma conta com CPF.

Para desenvolver: [`mobile/README.md`](mobile/README.md) e [`backend/README.md`](backend/README.md).

## Pipeline

O workflow [CI e APK](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml) roda a cada PR e a cada push na `main`:

1. **App:** tipos, testes com cobertura e regras do Firestore no emulador.
2. **API:** tipos e testes com cobertura.
3. **Cobertura:** a porcentagem aparece no resumo de cada execução e nos selos acima.
4. **APK:** gerado, conferido contra as [metas de desempenho](docs/desempenho.md) (orçamento de tamanho, sem sourcemaps, sem fontes externas) e publicado na release fixa [`apk-latest`](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/tag/apk-latest). Tags `v*` criam uma release versionada.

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
| Mike | Não definido |
| Samara Dany A. S. | Não definido |
| Yasmin Esther F. L. | Não definido |

## Privacidade e segurança

- **LGPD:** inventário de dados, prazos de retenção (alertas anonimizados após 12 meses por uma rotina diária na API), direitos das titulares, plano de resposta a incidentes e cuidados com menores em [`docs/lgpd.md`](docs/lgpd.md).
- **Vulnerabilidades:** relate em particular, conforme o [`SECURITY.md`](SECURITY.md). Resposta inicial em até 3 dias úteis.
- **Operação:** segredos e rotação, backup, alertas de erro e revisão de acessos em [`docs/operacao.md`](docs/operacao.md).

## Direitos autorais

© 2026 Equipe Ponto Helô — PIBIC Jr / FAPEAL. **Todos os direitos reservados.** O código está público para transparência e avaliação acadêmica; uso, cópia ou redistribuição dependem de autorização. Veja [LICENSE](LICENSE).
