<div align="center">

<img src="docs/social-preview.png" alt="Ponto Helô: rede de comércios de bairro que acolhem mulheres em situação de risco" width="720">

# Ponto Helô — Mapeando Proteção

**Rede de comércios de bairro que acolhem mulheres em situação de risco.**

[![CI e APK](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml/badge.svg)](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml)
[![Cobertura do app](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/pibicjrlu2026-byte/ponto-Hel-/badges/coverage-app.json)](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml)
[![Cobertura da API](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/pibicjrlu2026-byte/ponto-Hel-/badges/coverage-api.json)](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml)
[![API](https://img.shields.io/website?url=https%3A%2F%2Fponto-helo-api.vercel.app%2Fapi%2Fhealth&label=API&up_message=online&down_message=fora)](https://ponto-helo-api.vercel.app/api/health)
[![Última APK](https://img.shields.io/github/release/pibicjrlu2026-byte/ponto-Hel-.svg?display_name=release&label=APK)](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/tag/apk-latest)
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
<img src="mobile/docs/telas/demo.gif" alt="Sequência: tour do primeiro acesso, formação concluída, código de segurança, ponto com selo no mapa, rota, confirmação do alerta, contatos, calculadora do disfarce e modo escuro" width="260">
</div>

Vídeo 360 (7 min, sem áudio): [todas as funcionalidades do app](mobile/docs/telas/demo.mp4), do tour do primeiro acesso ao modo escuro. Todas as telas em [`mobile/docs/telas`](mobile/docs/telas). Os prints e o vídeo saem do workflow de CI (`gravar=true`), que roda o roteiro [`mobile/maestro/demo.yaml`](mobile/maestro/demo.yaml) num emulador Android com as [contas de teste](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Usu%C3%A1rios-de-Teste).

### Tipos de usuário e o que cada um faz

O Entrar é unificado: a pessoa informa CPF ou CNPJ e senha; depois de validar a credencial, o servidor carrega os acessos da conta. Usuárias, pesquisadoras e admins usam CPF; estabelecimentos usam CPF ou CNPJ. Pesquisadora e admin são acessos ligados a uma conta pessoal, não logins separados.

| Perfil | Como entra | O que pode fazer no app |
|---|---|---|
| **Visitante** | Sem conta | Ver o mapa público dos pontos aprovados (no app e na [web](https://ponto-helo-api.vercel.app/)), ver detalhes e traçar a rota a pé. |
| **Usuária** | CPF e senha | Tudo do visitante, mais: app disfarçado de calculadora com código próprio, código de coação, pedido de ajuda ao ponto mais próximo e aos contatos de confiança (com trajeto compartilhado por 30 min), botão do 190, acompanhar o alerta até chegar, dizer "Estou em segurança", avaliar o atendimento, histórico dos próprios alertas e apagar histórico ou conta. |
| **Estabelecimento (ponto de apoio)** | CPF ou CNPJ e senha | Cadastrar o ponto, fazer a formação (5 fases, nota no servidor), receber alertas só com vibração, conferir o código de segurança, conduzir o acolhimento em etapas (confirmar recebimento, registrar chegada, concluir), ver solicitações por situação, avaliações e o selo no mapa. Sem disfarce. |
| **Pesquisadora (equipe)** | Conta pessoal com CPF e código individual de uso único, informado no cadastro ou em Minha conta | Abre o **Painel da equipe**: cadastrar comércios na coleta em campo, ativar/desativar e validar estabelecimentos, editar as perguntas da formação e publicar nova versão, auditoria por estabelecimento, métricas da base, exportação e o registro de operações. |
| **Admin (coordenação)** | Conta pessoal com CPF e acesso administrativo concedido no backend | Tudo da pesquisadora, mais gerenciar estabelecimentos, pesquisadoras e usuárias. Admins podem convidar novas pessoas com código de uso único vinculado a CPF; a pessoa define a própria senha. O seed de referência existe apenas para emuladores locais de desenvolvimento/teste; não cria contas em produção. |

### Histórias de usuário em telas

**0. Primeiro acesso.** *Como pessoa que acabou de instalar, quero saber para que serve o app e dizer quem vai usar o celular.* Um tour curto, sem conta, explica o app e pergunta se é para a própria segurança (com disfarce) ou para um estabelecimento (sem disfarce).

| Boas-vindas | Quem vai usar | Estabelecimento |
|---|---|---|
| <img src="mobile/docs/telas/00a-tour-boas-vindas.png" width="180" alt="Tour do primeiro acesso: Ponto Helô, mapa de comércios preparados para acolher mulheres"> | <img src="mobile/docs/telas/00b-tour-quem-usa.png" width="180" alt="Escolha entre usar para a própria segurança ou para um estabelecimento"> | <img src="mobile/docs/telas/00c-tour-estabelecimento.png" width="180" alt="Tela do tour para estabelecimento: alerta discreto só com vibração"> |

**1. Estabelecimento faz a formação básica.** *Como estabelecimento, quero concluir o protocolo de acolhimento para meu ponto aparecer no mapa.* Um cadastro aprovado continua fora do mapa até a formação ser concluída. São 5 fases curtas em formato de jogo, cada uma com sua medalha, e a nota é calculada no servidor (o app nunca recebe o gabarito). Ao passar, o ponto ganha o emblema **"Ponto de Apoio Certificado"** e o selo no mapa. Cada versão nova do protocolo tem prazo para atualizar.

| Início do ponto | Lição | Acerto | Concluída |
|---|---|---|---|
| <img src="mobile/docs/telas/05-meu-estabelecimento-formacao.png" width="180" alt="Início do ponto com alertas, código de segurança e o botão Rever a formação"> | <img src="mobile/docs/telas/07-formacao-licao.png" width="180" alt="Lição da formação com a medalha da fase"> | <img src="mobile/docs/telas/08-formacao-acerto.png" width="180" alt="Resposta certa: Excelente decisão"> | <img src="mobile/docs/telas/10-formacao-resultado.png" width="180" alt="Emblema mestre: Você é um porto seguro, com as cinco medalhas das fases"> |

**2. Ponto recebe o alerta e confere quem pediu ajuda.** *Como estabelecimento, quero ser avisado de forma discreta e ter certeza de que estou falando com quem pediu ajuda.* O alerta chega só com vibração, sem o nome dela. Um código de segurança que muda sozinho aparece para os dois lados: ela diz o código e o ponto confere antes de acolher. Quem atende no ponto usa a conta do estabelecimento.

| Código de segurança | Histórico de alertas |
|---|---|
| <img src="mobile/docs/telas/10a-codigo-de-seguranca.png" width="180" alt="Cartão do código de segurança 41 79 que muda sozinho"> | <img src="mobile/docs/telas/10c-alertas-recebidos.png" width="180" alt="Lista de alertas recebidos pelo ponto"> |

**3. Usuária encontra o ponto mais próximo.** *Como usuária, quero ver o ponto de acolhimento mais próximo e ir até ele.* O mapa mostra só os pontos com formação em dia, com o selo, a distância e uma rota a pé que se recalcula se ela sair do caminho. Depois ela pode avaliar o ponto com estrelas.

| Ponto com selo | Detalhes | Rota | Avaliação |
|---|---|---|---|
| <img src="mobile/docs/telas/14-ponto-mais-proximo-com-selo.png" width="180" alt="Mapa com o ponto mais próximo a 937 metros e o selo formação em dia"> | <img src="mobile/docs/telas/15-detalhes-do-ponto.png" width="180" alt="Detalhes do ponto"> | <img src="mobile/docs/telas/16-rota-ate-o-ponto.png" width="180" alt="Rota passo a passo até o ponto"> | <img src="mobile/docs/telas/15c-avaliacao-enviada.png" width="180" alt="Avaliação do ponto enviada"> |

**4. Usuária pede ajuda.** *Como usuária, quero avisar o ponto e meus contatos com um toque.* O app confirma antes de enviar e manda a localização ao ponto mais próximo e aos contatos de confiança. O botão do 190 fica sempre visível e também pede confirmação.

| Confirmar o alerta | Contatos de confiança | Emergência | Minha conta |
|---|---|---|---|
| <img src="mobile/docs/telas/18-confirmar-alerta.png" width="180" alt="Confirmação antes de enviar o alerta ao ponto"> | <img src="mobile/docs/telas/19a-contatos-de-confianca.png" width="180" alt="Gerar código de convite para um contato de confiança"> | <img src="mobile/docs/telas/19c-emergencia-190.png" width="180" alt="Confirmação antes de abrir o discador com o 190"> | <img src="mobile/docs/telas/19-minha-conta.png" width="180" alt="Minha conta com alertas, contatos, equipe, disfarce e exclusão da conta"> |

**5. Usuária esconde o app.** *Como usuária, quero que o app pareça uma calculadora para ninguém saber que eu o uso.* Ao entrar com a conta dela, o disfarce liga na hora (mesmo num celular marcado como estabelecimento). Ela cria o código na própria calculadora e o confere antes de salvar. Depois, o app abre como calculadora e só mostra o mapa com o código seguido de "=".

| Criar o código | Conferir | Calculadora | Desbloqueado |
|---|---|---|---|
| <img src="mobile/docs/telas/02-codigo-na-calculadora.png" width="180" alt="Código 2580 digitado na calculadora"> | <img src="mobile/docs/telas/03-codigo-repetido.png" width="180" alt="Confirmação do código antes de salvar"> | <img src="mobile/docs/telas/20-disfarce-calculadora.png" width="180" alt="App aberto como calculadora"> | <img src="mobile/docs/telas/21-desbloqueado.png" width="180" alt="Mapa depois de digitar o código e igual"> |

**6. Transparência, modo escuro e mais.** *Como qualquer pessoa, quero saber o que o app faz com meus dados e usá-lo do jeito que for mais confortável.* A tela Sobre mostra a versão, o commit, as permissões e os links de privacidade, termos e acessibilidade. O modo escuro tem camadas, sem preto puro, e o mapa escuro mantém ruas e nomes legíveis.

| Sobre e transparência | Link inválido | Modo escuro: mapa | Modo escuro: conta |
|---|---|---|---|
| <img src="mobile/docs/telas/10d-sobre-e-transparencia.png" width="180" alt="Versão, commit e o que o app acessa"> | <img src="mobile/docs/telas/10f-tela-nao-encontrada.png" width="180" alt="Tela não encontrada com o botão Voltar ao mapa"> | <img src="mobile/docs/telas/22-modo-escuro-mapa.png" width="180" alt="Mapa e painel do ponto no modo escuro"> | <img src="mobile/docs/telas/23-modo-escuro-conta.png" width="180" alt="Minha conta no modo escuro"> |

**7. Login integrado e permissões resolvidas no servidor.** *Como pessoa que vai entrar, quero usar um único formulário; como pesquisadora, quero ativar meu acesso com um código individual enviado pela coordenação.* O login aceita CPF para conta pessoal/admin e CPF ou CNPJ para estabelecimento; o perfil não é escolhido antes da autenticação. No cadastro pessoal, o código opcional válido concede acesso de pesquisadora. O mesmo acesso também pode ser resgatado depois em Minha conta. Cada conta guarda a versão do tour que já viu.

| Login por documento | Tour da conta |
|---|---|
| <img src="mobile/docs/telas/04a-entrar.png" width="180" alt="Tela de login unificado por CPF ou CNPJ e senha"> | <img src="mobile/docs/telas/25-tour-da-conta.jpg" width="180" alt="Tour da conta do estabelecimento: alerta discreto, só vibração e código de segurança"> |

**8. Estabelecimento acompanha tudo num painel.** *Como estabelecimento, quero ver de relance se estou ativo, os pedidos e minha formação.* O início mostra o selo, os números (solicitações, acolhimentos, nota das avaliações), os pedidos ativos, o código de segurança e o guia rápido. Abas embaixo: Início, Solicitações (Em aberto, Em andamento, Concluídas, com o 190 sempre à mão), Formação e Conta. Quando chega um alerta, o atendimento segue em etapas: confirmar o recebimento e preparar a sala, registrar a chegada dela e concluir o acolhimento.

| Início | Solicitações | Formação | Conta |
|---|---|---|---|
| <img src="mobile/docs/telas/26-painel-estabelecimento-inicio.jpg" width="180" alt="Início do estabelecimento com selo Ponto de Acolhimento ativo, métricas, pedidos ativos e código de segurança"> | <img src="mobile/docs/telas/27-painel-estabelecimento-solicitacoes.jpg" width="180" alt="Solicitações com filtros Em aberto, Em andamento e Concluídas e o botão Suporte emergencial 190"> | <img src="mobile/docs/telas/28-painel-estabelecimento-formacao.jpg" width="180" alt="Formação básica em dia, versão 1, com as cinco medalhas"> | <img src="mobile/docs/telas/29-painel-estabelecimento-conta.jpg" width="180" alt="Minha conta do estabelecimento: histórico, formação, dados do ponto, sobre e sair"> |

**9. Usuária chega ao ponto e encerra.** *Como usuária, quero saber que fui recebida e dizer que estou bem.* Com o alerta ativo, uma faixa mostra "Alerta ativo · ponto avisado · trajeto compartilhado". Ao chegar, ela vê "Você chegou ao ponto de apoio" e pode tocar em **Estou em segurança (finalizar)**, que encerra o alerta. Em seguida avalia o atendimento com estrelas e respostas rápidas ("Equipe discreta", "Me senti segura"…).

**10. Equipe do projeto audita a rede.** *Como pesquisadora, quero cadastrar e acompanhar os estabelecimentos e a formação.* Após o login unificado, as contas autorizadas veem o **Painel da equipe** com quatro abas. **Empresas:** busca por nome ou CNPJ, filtros (Todos, Pendentes, Ativos, Bloqueados), chave de ativar/desativar com checklist ou motivo, Validar e Ver detalhes. **Protocolos:** perguntas de cada módulo com a resposta certa marcada, para editar, incluir, remover e publicar nova versão. **Relatórios:** status, pessoas formadas, nota média, avaliação e histórico de credenciamento. **Base:** totais por situação, indicadores com exportação e a **Saúde do sistema**. Os registros de operações são clicáveis, classificados e podem ser marcados como em análise, revisados ou ignorados; exibem apenas metadados seguros, sem conteúdo bruto, localização ou informações do dispositivo.

**11. Todo mundo fica na versão mais nova.** *Como pessoa usando o app, quero saber quando há atualização.* Se o APK instalado estiver atrás da última release do repositório, o app mostra **Atualização pendente** com o botão para baixar. O app web confere a versão no servidor: ao abrir, limpa o cache e recarrega sozinho; com o app já aberto, mostra o aviso com **Atualizar agora**. O aviso nunca aparece na calculadora do disfarce.

Histórias completas, com critérios de aceite: [wiki › Histórias de Usuário](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Hist%C3%B3rias-de-Usu%C3%A1rio).

- **Mapa público** dos pontos aprovados e com formação em dia, sem login, com a linha até o mais próximo. Google Maps quando o build tem a chave; OpenStreetMap sem ela.
- **Mapa na web** ([ponto-helo-api.vercel.app](https://ponto-helo-api.vercel.app/)), sem instalar o app: lista e mapa dos mesmos pontos, ordenados pela distância se a visitante permitir a localização (calculada só no aparelho), com "Como chegar" e o link do APK.
- **App web instalável** ([ponto-helo-api.vercel.app/app](https://ponto-helo-api.vercel.app/app)): versão Expo para Safari/iPhone, com o mesmo login unificado por CPF/CNPJ; o Vercel recompila as telas a cada deploy.
- **Pedido de ajuda** ao ponto mais próximo e aos contatos de confiança, validado no servidor, com notificação push e trajeto compartilhado por 30 minutos.
- **Modo disfarce** (só para a usuária): o app abre como calculadora e só mostra o mapa com o código.
- **Emblemas da formação**: uma medalha por fase e o emblema mestre "Ponto de Apoio Certificado", nos temas claro e escuro.
- **Código de segurança**: o ponto confere quem pediu ajuda com um código que muda sozinho.
- **Modo escuro em camadas** no app e no site, com o mapa escuro legível.
- **Privacidade, termos e acessibilidade** em páginas próprias no site, ligadas também no app.
- **Login e cadastro unificados por documento**, com resolução do perfil após autenticação e consentimento registrado (LGPD). A conta pessoal aceita apenas CPF; o estabelecimento aceita CPF ou CNPJ. Os códigos opcionais de pesquisadora e convite admin são individuais e de uso único; o de pesquisadora expira em sete dias e o convite admin em 24 horas.
- **Tour por conta**: cada conta vê a versão atual do tour do seu perfil; passo novo faz todas as contas verem de novo.
- **Painel do estabelecimento** com abas (Início, Solicitações, Formação, Conta) e o **acolhimento em etapas** (recebimento, chegada, conclusão), com o 190 sempre à mão.
- **Painel da equipe** (pesquisadoras e admins autorizadas): empresas, protocolos, auditoria individual, métricas da base e exportação.
- **Rastreabilidade**: chamadas da API têm `X-Request-Id`; falhas e ações concluídas ficam 30 dias no registro de operações. A equipe pode abrir os detalhes e registrar a triagem. O registro não armazena corpos de requisição, localização, dispositivo ou sistema operacional.
- **Aviso de atualização**: APK atrás da última release mostra "Atualização pendente"; o app web limpa o cache e recarrega quando sai uma versão nova.
- **Formação dos pontos de apoio**: protocolo de acolhimento em módulos, nota calculada no servidor, selo no mapa, prazo para atualizar a cada nova versão e registro auditável de cada passo.

## Estrutura

| Pasta | O que é | Tecnologia |
|---|---|---|
| [`mobile/`](mobile) | App Android e app web instalável em `/app` | TypeScript, React Native, Expo SDK 58 |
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

| Estudante | Área de Atuação |
| :--- | :--- |
| **Erick Emanoel O.** | Desenvolvimento |
| **Mike Ramalho Martins** | Desenvolvimento |
| **Alex Yara A. S.** | Pesquisa |
| **Gustavo Henrique C. S.** | Pesquisa |
| **Klarissy Bianca L. S.** | Pesquisa |
| **Paulo Ricardo A. S.** | Pesquisa |
| **Samara Dany A. S.** | Pesquisa |
| **Yasmin Esther F. L.** | Pesquisa |
| **Maria Yara S. A.** | Marketing |
| **Jonathan A. S.** | Multimídia |

## Privacidade e segurança

- **LGPD:** inventário de dados, prazos de retenção (alertas anonimizados após 12 meses por uma rotina diária na API), direitos das titulares, plano de resposta a incidentes e cuidados com menores em [`docs/lgpd.md`](docs/lgpd.md).
- **Vulnerabilidades:** relate em particular, conforme o [`SECURITY.md`](SECURITY.md). Resposta inicial em até 3 dias úteis.
- **Operação:** segredos e rotação, backup, alertas de erro e revisão de acessos em [`docs/operacao.md`](docs/operacao.md).

## Direitos autorais

© 2026 Equipe Ponto Helô — PIBIC Jr / FAPEAL. **Todos os direitos reservados.** O código está público para transparência e avaliação acadêmica; uso, cópia ou redistribuição dependem de autorização. Veja [LICENSE](LICENSE).
