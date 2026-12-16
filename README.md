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
![Expo](https://img.shields.io/badge/Expo-SDK%2059-000020?logo=expo)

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

Vídeo (7 min, sem áudio): [passeio pelo app](mobile/docs/telas/demo.mp4), do primeiro acesso ao modo escuro. Todas as telas estão em [`mobile/docs/telas`](mobile/docs/telas). Os prints `.png` e o vídeo saem do workflow de CI (`gravar=true`), que roda o roteiro [`mobile/maestro/demo.yaml`](mobile/maestro/demo.yaml) num emulador Android com as [contas de teste](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Usu%C3%A1rios-de-Teste).

> **Sobre as imagens:** o vídeo e os prints são de 8 a 12/12/2026. De 14 a 16/12 mudaram a tela inicial, o Entrar, o Perfil (antes "Minha conta"), o botão **Gerar alerta de ajuda** (antes "Avisar ponto e contatos"), o alerta ativo e o painel da equipe. Onde a imagem e o texto forem diferentes, vale o texto.

### Tipos de usuário e o que cada um faz

O Entrar é unificado: a pessoa informa CPF ou CNPJ e senha; depois de validar a credencial, o servidor carrega os acessos da conta. Usuárias, pesquisadoras e admins usam CPF; estabelecimentos usam CPF ou CNPJ. Pesquisadora e admin são acessos ligados a uma conta pessoal, não logins separados.

| Perfil | Como entra | O que pode fazer no app |
|---|---|---|
| **Visitante** | Sem conta | Ver o mapa público dos pontos aprovados (no app e na [web](https://ponto-helo-api.vercel.app/)), ver detalhes e traçar a rota a pé. |
| **Usuária** | CPF e senha | Tudo do visitante, mais: app disfarçado de calculadora com código próprio, código de coação, pedido de ajuda ao ponto mais próximo e aos contatos de confiança (com trajeto compartilhado por 30 min), botão do 190, acompanhar o alerta até chegar, cancelar com justificativa, dizer "Estou em segurança", avaliar o atendimento, histórico dos próprios alertas e apagar histórico ou conta. |
| **Estabelecimento (ponto de apoio)** | CPF ou CNPJ e senha | Cadastrar o ponto, fazer a formação (módulos curtos, nota no servidor), receber alertas só com vibração, conferir o código de segurança, conduzir o acolhimento em etapas (confirmar recebimento, registrar chegada, concluir), ver solicitações por situação, avaliações e o selo no mapa. Sem disfarce. |
| **Pesquisadora (equipe)** | Conta pessoal com CPF e código individual de uso único, informado no cadastro ou no Perfil, em Outros acessos | Abre o **Painel da equipe**: cadastrar pontos em 6 etapas, com rascunho; ver a lista de pontos (dados de contato só dos que ela cadastrou); criar e publicar protocolos de formação. |
| **Admin (coordenação)** | Conta pessoal com CPF e acesso administrativo concedido no backend | Tudo da pesquisadora, mais validar, editar e bloquear pontos, revisar mudanças de pontos já aprovados, gerenciar usuárias e códigos de acesso, ver relatórios, métricas, alertas cancelados sem justificativa e o registro de operações, e exportar dados. Admins podem convidar novas pessoas com código de uso único vinculado a CPF; a pessoa define a própria senha. O seed de referência existe apenas para emuladores locais de desenvolvimento/teste; não cria contas em produção. |

### Histórias de usuário em telas

**0. Primeiro acesso.** *Como pessoa que acabou de instalar, quero entrar ou criar minha conta sem rodeios.* A tela inicial tem Entrar, Criar conta, Ver o mapa sem conta e o botão do 190. Criar conta pergunta o tipo (ponto de acolhimento ou usuária) antes dos dados; o disfarce de calculadora só é configurado depois que a conta de usuária existe.

**1. Estabelecimento faz a formação básica.** *Como estabelecimento, quero concluir o protocolo de acolhimento para meu ponto aparecer no mapa.* Um cadastro aprovado continua fora do mapa até a formação ser concluída. São módulos curtos em formato de jogo, cada um com sua medalha, e a nota é calculada no servidor (o app nunca recebe o gabarito). Ao passar, o ponto ganha o emblema **"Ponto de Apoio Certificado"** e o selo no mapa. Pode haver mais de um protocolo no ar; a cada versão nova, quem estava em dia tem **48 horas** para atualizar sem sair do mapa. Os prints mostram a versão 1, com 5 fases.

| Início do ponto | Lição | Acerto | Concluída |
|---|---|---|---|
| <img src="mobile/docs/telas/05-meu-estabelecimento-formacao.png" width="180" alt="Início do ponto com alertas, código de segurança e o botão Rever a formação"> | <img src="mobile/docs/telas/07-formacao-licao.png" width="180" alt="Lição da formação com a medalha da fase"> | <img src="mobile/docs/telas/08-formacao-acerto.png" width="180" alt="Resposta certa: Excelente decisão"> | <img src="mobile/docs/telas/10-formacao-resultado.png" width="180" alt="Emblema mestre: Você é um porto seguro, com as cinco medalhas das fases"> |

**2. Ponto recebe o alerta e confere quem pediu ajuda.** *Como estabelecimento, quero ser avisado de forma discreta e ter certeza de que estou falando com quem pediu ajuda.* O alerta chega só com vibração, sem o nome dela. Um código de segurança que muda sozinho aparece para os dois lados: ela diz o código e o ponto confere antes de acolher. Quem atende no ponto usa a conta do estabelecimento.

| Código de segurança | Histórico de alertas |
|---|---|
| <img src="mobile/docs/telas/10a-codigo-de-seguranca.png" width="180" alt="Cartão do código de segurança, que muda sozinho"> | <img src="mobile/docs/telas/10c-alertas-recebidos.png" width="180" alt="Lista de alertas recebidos pelo ponto"> |

**3. Usuária encontra o ponto mais próximo.** *Como usuária, quero ver o ponto de acolhimento mais próximo e ir até ele.* O mapa mostra só os pontos com formação em dia, com o selo, a distância e uma rota a pé que se recalcula se ela sair do caminho. A lista traz os mesmos pontos, do mais perto ao mais longe, com filtros por tipo e por aberto agora. Depois ela pode avaliar o ponto com estrelas.

| Ponto com selo | Lista e filtros | Detalhes | Rota |
|---|---|---|---|
| <img src="mobile/docs/telas/14-ponto-mais-proximo-com-selo.png" width="180" alt="Mapa com o ponto mais próximo a 937 metros e o selo formação em dia"> | <img src="mobile/docs/telas/14a-lista-de-pontos.png" width="180" alt="Lista de pontos de acolhimento com filtros por tipo de comércio e abertos agora"> | <img src="mobile/docs/telas/15-detalhes-do-ponto.png" width="180" alt="Detalhes do ponto"> | <img src="mobile/docs/telas/16-rota-ate-o-ponto.png" width="180" alt="Rota passo a passo até o ponto"> |

**4. Usuária pede ajuda.** *Como usuária, quero avisar o ponto e meus contatos com um toque.* O app confirma antes de enviar e manda a localização ao ponto mais próximo, a qualquer distância, e aos contatos de confiança. Para cancelar, ela pode justificar; sem justificativa, a administração vê o caso e o endereço, sem saber quem pediu. O botão do 190 fica sempre visível e também pede confirmação.

| Confirmar o alerta | Contatos de confiança | Histórico | Emergência |
|---|---|---|---|
| <img src="mobile/docs/telas/18-confirmar-alerta.png" width="180" alt="Confirmação antes de enviar o alerta ao ponto"> | <img src="mobile/docs/telas/19a-contatos-de-confianca.png" width="180" alt="Gerar código de convite para um contato de confiança"> | <img src="mobile/docs/telas/19b-historico-de-alertas.png" width="180" alt="Histórico com alertas enviados e recebidos"> | <img src="mobile/docs/telas/19c-emergencia-190.png" width="180" alt="Confirmação antes de abrir o discador com o 190"> |

**5. Usuária esconde o app.** *Como usuária, quero que o app pareça uma calculadora para ninguém saber que eu o uso.* Ao entrar com a conta dela, o disfarce liga na hora (mesmo num celular marcado como estabelecimento). Ela cria o código na própria calculadora e o confere antes de salvar. Depois, o app abre como calculadora e só mostra o mapa com o código seguido de "=". No Android, o nome e o ícone fora do app também são de uma calculadora.

| Criar o código | Conferir | Calculadora | Desbloqueado |
|---|---|---|---|
| <img src="mobile/docs/telas/02-codigo-na-calculadora.png" width="180" alt="Código 2580 digitado na calculadora"> | <img src="mobile/docs/telas/03-codigo-repetido.png" width="180" alt="Confirmação do código antes de salvar"> | <img src="mobile/docs/telas/20-disfarce-calculadora.png" width="180" alt="App aberto como calculadora"> | <img src="mobile/docs/telas/21-desbloqueado.png" width="180" alt="Mapa depois de digitar o código e igual"> |

**6. Transparência, modo escuro e mais.** *Como qualquer pessoa, quero saber o que o app faz com meus dados e usá-lo do jeito que for mais confortável.* A tela Sobre mostra a versão, o commit, as permissões e os links de privacidade, termos e acessibilidade. O modo escuro tem camadas, sem preto puro, e o mapa escuro mantém ruas e nomes legíveis.

| Sobre e transparência | Link inválido | Modo escuro: mapa | Modo escuro: conta |
|---|---|---|---|
| <img src="mobile/docs/telas/10d-sobre-e-transparencia.png" width="180" alt="Versão, commit e o que o app acessa"> | <img src="mobile/docs/telas/10f-tela-nao-encontrada.png" width="180" alt="Tela não encontrada com o botão Voltar ao mapa"> | <img src="mobile/docs/telas/22-modo-escuro-mapa.png" width="180" alt="Mapa e painel do ponto no modo escuro"> | <img src="mobile/docs/telas/23-modo-escuro-conta.png" width="180" alt="Minha conta no modo escuro"> |

**7. Login integrado e permissões resolvidas no servidor.** *Como pessoa que vai entrar, quero usar um único formulário; como pesquisadora, quero ativar meu acesso com um código individual enviado pela coordenação.* O login aceita CPF para conta pessoal/admin e CPF ou CNPJ para estabelecimento; o perfil não é escolhido antes da autenticação. No cadastro pessoal, o código opcional válido concede acesso de pesquisadora. O mesmo acesso também pode ser resgatado depois no Perfil. Em Aparelhos conectados, a pessoa vê onde a conta está aberta e encerra qualquer acesso. Cada conta guarda a versão do tour que já viu.

| Login por documento | Tour da conta |
|---|---|
| <img src="mobile/docs/telas/04a-entrar.png" width="180" alt="Tela de login unificado por CPF ou CNPJ e senha"> | <img src="mobile/docs/telas/25-tour-da-conta.jpg" width="180" alt="Tour da conta do estabelecimento: alerta discreto, só vibração e código de segurança"> |

**8. Estabelecimento acompanha tudo num painel.** *Como estabelecimento, quero ver de relance se estou ativo, os pedidos e minha formação.* O início mostra o selo, os números (solicitações, acolhimentos, nota das avaliações), os pedidos ativos, o código de segurança e o guia rápido. Abas embaixo: Início, Solicitações (Em aberto, Em andamento, Concluídas, com o 190 sempre à mão), Formação e Perfil. Quando chega um alerta, o atendimento segue em etapas: confirmar o recebimento e preparar a sala, registrar a chegada dela e concluir o acolhimento. Se um ponto já aprovado muda os dados, a mudança passa por revisão e o mapa continua com os dados antigos até a aprovação.

| Início | Solicitações | Formação | Perfil |
|---|---|---|---|
| <img src="mobile/docs/telas/26-painel-estabelecimento-inicio.jpg" width="180" alt="Início do estabelecimento com selo Ponto de Acolhimento ativo, métricas, pedidos ativos e código de segurança"> | <img src="mobile/docs/telas/27-painel-estabelecimento-solicitacoes.jpg" width="180" alt="Solicitações com filtros Em aberto, Em andamento e Concluídas e o botão Suporte emergencial 190"> | <img src="mobile/docs/telas/28-painel-estabelecimento-formacao.jpg" width="180" alt="Formação básica em dia, versão 1, com as cinco medalhas"> | <img src="mobile/docs/telas/29-painel-estabelecimento-conta.jpg" width="180" alt="Minha conta do estabelecimento: histórico, formação, dados do ponto, sobre e sair"> |

**9. Usuária chega ao ponto e encerra.** *Como usuária, quero saber que fui recebida e dizer que estou bem.* Com o alerta ativo, o painel do mapa mostra se o ponto já confirmou, o código para dizer ao chegar e o próximo passo da rota, com "Cancelar alerta" e "Ligar 190" sempre à mão. Ao chegar, ela vê "Você chegou ao ponto de apoio" e pode tocar em **Estou em segurança (finalizar)**, que encerra o alerta. Em seguida avalia o atendimento com estrelas e respostas rápidas ("Equipe discreta", "Me senti segura"…).

| Chegada ao ponto | Avaliar | Avaliação enviada |
|---|---|---|
| <img src="mobile/docs/telas/17-chegando-ao-ponto.png" width="180" alt="Painel da rota com o aviso Você chegou ao ponto de acolhimento"> | <img src="mobile/docs/telas/15a-avaliar-ponto.png" width="180" alt="Avaliação do ponto com cinco estrelas e comentário opcional"> | <img src="mobile/docs/telas/15c-avaliacao-enviada.png" width="180" alt="Aviso de avaliação enviada"> |

**10. Equipe do projeto cuida da rede.** *Como equipe, quero cadastrar e acompanhar os pontos e a formação.* Depois do login, as contas autorizadas veem o **Painel da equipe** (ainda sem print):

- **Pontos › Lista:** um cadastro só para administração e pesquisadoras, em 6 etapas (identificação, endereço, contato, horário, equipe e revisão), com rascunho para continuar depois. A administração valida, edita e bloqueia.
- **Pontos › Protocolos:** perguntas de cada módulo com a resposta certa marcada, para editar, publicar versão nova ou relançar.
- **Pontos › Relatórios e Métricas** (só administração): situação e histórico de cada ponto, gráficos por assunto, exportação, alertas cancelados sem justificativa e o registro de operações.
- **Usuárias › Lista e Acessos** (só administração): contas, permissões e códigos de acesso de uso único.

**11. Todo mundo fica na versão mais nova.** *Como pessoa usando o app, quero saber quando há atualização.* Se o APK instalado estiver atrás da última release do repositório, o app mostra **Atualização pendente** com o botão para baixar. O app web confere a versão no servidor: ao abrir, limpa o cache e recarrega sozinho; com o app já aberto, mostra o aviso com **Atualizar agora**. O aviso nunca aparece na calculadora do disfarce.

Histórias completas, com critérios de aceite: [wiki › Histórias de Usuário](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Hist%C3%B3rias-de-Usu%C3%A1rio).

- **Mapa público** dos pontos aprovados e com formação em dia, sem login, com a linha até o mais próximo. O mapa é sempre o Google Maps; se ele não abrir, a lista continua.
- **Site e mapa na web** ([ponto-helo-api.vercel.app](https://ponto-helo-api.vercel.app/)), sem instalar o app: página inicial com a instalação por aparelho e, em página própria, lista e mapa dos mesmos pontos, ordenados pela distância se a visitante permitir a localização (calculada só no aparelho), com "Como chegar" e o link do APK.
- **App web instalável** ([ponto-helo-api.vercel.app/app](https://ponto-helo-api.vercel.app/app)): versão Expo para Safari/iPhone, com o mesmo login unificado por CPF/CNPJ; o Vercel recompila as telas a cada deploy.
- **Pedido de ajuda** ao ponto mais próximo e aos contatos de confiança, validado no servidor, com notificação push e trajeto compartilhado por 30 minutos.
- **Modo disfarce** (só para a usuária): o app abre como calculadora e só mostra o mapa com o código. No Android, o nome e o ícone fora do app também são neutros.
- **Emblemas da formação**: uma medalha por fase e o emblema mestre "Ponto de Apoio Certificado", nos temas claro e escuro.
- **Código de segurança**: o ponto confere quem pediu ajuda com um código que muda sozinho.
- **Modo escuro em camadas** no app e no site, com o mapa escuro legível.
- **Privacidade, termos e acessibilidade** em páginas próprias no site, ligadas também no app.
- **Login e cadastro unificados por documento**, com resolução do perfil após autenticação e consentimento registrado (LGPD). A conta pessoal aceita apenas CPF; o estabelecimento aceita CPF ou CNPJ. Os códigos opcionais de pesquisadora e convite admin são individuais e de uso único; o de pesquisadora expira em sete dias e o convite admin em 24 horas.
- **Tour por conta**: cada conta vê a versão atual do tour do seu perfil; passo novo faz todas as contas verem de novo.
- **Painel do estabelecimento** com abas (Início, Solicitações, Formação, Perfil) e o **acolhimento em etapas** (recebimento, chegada, conclusão), com o 190 sempre à mão.
- **Painel da equipe**: cadastro único de pontos com rascunho e protocolos para toda a equipe; relatórios, métricas, exportação, usuárias e códigos de acesso só para a administração.
- **Rastreabilidade**: chamadas da API têm `X-Request-Id`; falhas e ações concluídas ficam 30 dias no registro de operações. A administração abre os detalhes e registra a triagem. O registro guarda tipo de conta, aparelho e sistema (sem modelo), cidade aproximada pela rede e os nomes dos campos enviados; nunca os valores, o GPS, o IP ou quem é a usuária.
- **Aparelhos conectados**: cada conta vê onde está aberta, encerra um acesso ou todos e consulta o histórico.
- **Aviso de atualização**: APK atrás da última release mostra "Atualização pendente"; o app web limpa o cache e recarrega quando sai uma versão nova.
- **Formação dos pontos de acolhimento**: um ou mais protocolos em módulos, nota calculada no servidor, selo no mapa, 48 horas para atualizar a cada versão nova, histórico de tudo o que foi concluído e registro auditável de cada passo.

### Mapa na web

Prints de 08/12/2026, anteriores à página inicial nova, com pontos fictícios.

| Claro | Escuro | Sem conexão |
|---|---|---|
| <img src="docs/mapa-web/1-mapa-claro.jpg" width="180" alt="Mapa na web no tema claro, com a posição da visitante e um ponto"> | <img src="docs/mapa-web/2-mapa-escuro.jpg" width="180" alt="Mapa na web no tema escuro, com três pontos"> | <img src="docs/mapa-web/4-sem-conexao-lista-salva.jpg" width="180" alt="Aviso de que a lista salva está sendo mostrada sem conexão"> |

## Estrutura

| Pasta | O que é | Tecnologia |
|---|---|---|
| [`mobile/`](mobile) | App Android e app web instalável em `/app` | TypeScript, React Native, Expo SDK 59 |
| [`backend/`](backend) | API ([ponto-helo-api.vercel.app](https://ponto-helo-api.vercel.app/api/health)) e mapa público na web (`backend/public/`) | TypeScript, Vercel Functions, Firebase Admin, FCM; página em JavaScript puro com Google Maps |
| [`database/`](database) | Novo banco PostgreSQL, um diretório por entidade (criado no Neon, [ainda não usado pelo app](#banco-de-dados)) | PostgreSQL 18, PostGIS, pgvector |
| [`docs/`](docs) | [LGPD e resposta a incidentes](docs/lgpd.md), [operação e segredos](docs/operacao.md), [metas de desempenho](docs/desempenho.md), imagem de divulgação e prints do mapa na web | — |

### Arquitetura

O código é organizado por funcionalidade. Cada uma guarda suas regras puras, o acesso a dados atrás de uma interface e, no app, seus hooks e componentes. Telas e rotas HTTP só compõem as peças.

```
mobile/src/
  app/                  telas do Expo Router (finas)
  features/<nome>/      conta:    auth, account, onboarding, guide, disguise, privacy
    domain/             ajuda:    map, points, guidance, alerts, contacts, invites,
    data/                         emergency, safetyCode, notifications, reviews
    hooks/              pontos:   partner, registry, training
    components/         equipe:   team, admin, research, userAdmin, insights, fieldwork
                        app:      about, updates
  shared/               cliente Firebase, cliente da API, localização, tema, acessibilidade

backend/
  api/                  rotas da Vercel (finas)
  public/               site e mapa na web
  src/modules/<nome>/   conta:    account, accountRegistration, authentication,
                                  emailVerification, passwordReset, invites, devices
                        ajuda:    alerts, locations, safetyCode, route
                        pontos:   points, pointRegistry, pointAccess, accreditation,
                                  companyAdmin, training
                        equipe:   userAdmin, insights, fieldwork, retention
                        regras, portas, casos de uso e infra/ (Firestore, FCM, OSRM)
  src/shared/           geo, http, limite de requisições, Firebase Admin
  src/app/              composição, mapa de erros, limites por rota

database/esquema/
  base/                 extensões, tipos, utilitários, permissões de schema
  entidades/<nome>/     tabelas, índices, funções, gatilhos, RLS e permissões
```

As regras de negócio (CPF, código do disfarce, rota, distância, validação de GPS, lotes de localização) ficam nas pastas `domain/` de cada funcionalidade, sem dependência de Firebase ou React, e são as mais testadas. O mapa é uma interface com duas implementações do Google Maps (Android e web), e a API depende de portas (`ports.ts`) implementadas pelo Firebase e por um banco em memória nos testes.

## Banco de dados

O projeto tem dois bancos, em momentos diferentes:

| | Cloud Firestore | PostgreSQL |
|---|---|---|
| **Situação** | **Em uso** pelo app e pela API | Esquema criado no Neon em 08/12/2026; **ainda não recebe dados do app** |
| **Região** | São Paulo | São Paulo |
| **Papel** | Contas, pontos, alertas e formação | Substituir o Firestore quando a rede crescer e alimentar análises |
| **Quem protege os dados** | [Regras do Firestore](mobile/firebase/firestore.rules), negadas por padrão, e a API | RLS (segurança por linha), papéis sem acesso total e dados pessoais cifrados |
| **Detalhes** | [`docs/lgpd.md`](docs/lgpd.md) e [`backend/README.md`](backend/README.md) | [`database/README.md`](database/README.md) |

```mermaid
flowchart LR
  app["App e app web"] -->|"o que as regras permitem"| fs[("Firestore<br/>em uso")]
  app -->|"alertas, rotas, formação,<br/>cadastro e edição"| api["API na Vercel"]
  site["Mapa na web"] -->|"GET /api/points"| api
  api --> fs
  fs -.->|"migração futura"| pg[("PostgreSQL<br/>no Neon")]
```

### Como os dados estão organizados hoje

A mudança principal é o **registro único do ponto**. Antes, a empresa ficava em `companies` e o ponto em `points`; agora tudo está em `points/{uid}`. A coleção `companies` ficou fechada, só como cópia para voltar atrás.

| Assunto | Coleções | O que guardam |
|---|---|---|
| **Contas** | `users` (com `contacts`, `devices` e `private`), `invites` | Perfil, consentimento, contatos de confiança, aparelhos e sessões |
| **Equipe** | `admins`, `researchers`, `researcherCodes`, `adminInvitations`, `adminAudit` | Permissões, códigos de uso único e histórico de mudanças |
| **Pontos** | `points` (com `reviews`, `trainings`, `trainingEvents` e `decisions`), `pointSecrets`, `pointDrafts`, `firstAccess` | Cadastro, avaliações, formação e decisões; segredo do código de segurança, rascunhos e senha do primeiro login |
| **Pedidos de ajuda** | `alerts` (com `locations` e `ratings`), `alertSenders`, `alertCancellations`, `notifications` | Alerta, trajeto, avaliação, cancelamento e registro de envio |
| **Formação** | `training`, `trainingVersions`, `trainingAnswers`, `protocolLibrary` | Protocolos no ar, versões antigas e gabarito |
| **Campo e operação** | `mappedShops`, `usabilitySurveys`, `usageDaily`, `opsEvents` | Comércios mapeados, questionário anônimo, contadores e registro de operações |

Cuidados que valem para todo o banco:

- **O mapa público não lê o banco direto.** Ele usa `GET /api/points`, que devolve só os campos públicos, sem CNPJ.
- **O ponto não sabe quem pediu ajuda.** O alerta chega sem nome e sem identificador; a ligação fica em `alertSenders`, que o ponto não lê.
- **Gabarito, segredos, rascunhos e sessões** só o servidor lê.
- **Ponto aprovado só muda pela API**, que abre a revisão e mantém os dados antigos no mapa.
- **Publicar uma versão da formação nunca apaga a anterior.**

### A nova arquitetura, em PostgreSQL

O esquema separa os dados por finalidade, para que nenhuma parte do sistema veja mais do que precisa:

| Schema | O que guarda |
|---|---|
| `sec` | Contas, dados pessoais cifrados, sessões e permissões da equipe |
| `app` | Pontos, horários, formação, pedidos de ajuda, contatos, avaliações e consentimentos |
| `audit` | Registro de auditoria encadeado, em que uma alteração deixa rastro |
| `staging` | Entrada de dados oficiais (serviços públicos e CNPJ) antes da conferência |

```mermaid
flowchart TB
  contas["sec.accounts<br/>conta"] --> pii["sec.account_pii<br/>dados pessoais cifrados"]
  contas --> sessoes["sec.user_sessions<br/>sessões"]
  contas --> contatos["app.trusted_contacts<br/>contatos de confiança"]
  contas --> ocorrencias["app.occurrences<br/>pedidos de ajuda"]
  ocorrencias --> destinos["app.occurrence_recipients<br/>quem foi avisado"]
  ocorrencias --> trajeto["app.occurrence_locations<br/>trajeto"]
  pontos["app.support_points<br/>empresa e ponto juntos"] --> horarios["app.support_point_hours<br/>horários"]
  pontos --> formacao["app.support_point_trainings<br/>formação"]
  pontos --> avaliacoes["app.point_reviews<br/>avaliações"]
  pontos --> destinos
```

- **Busca por distância** com PostGIS e busca por significado com pgvector.
- **Tabelas que crescem muito** (pedidos, trajetos, sessões, auditoria) divididas por período, para apagar dados antigos sem travar o banco.
- **Testado no CI:** cada PR cria o banco do zero e roda os testes de [`database/testes`](database/testes).

**Falta para migrar:** incluir no modelo os vários protocolos de formação e o prazo de 48 horas, que hoje só existem no Firestore; ligar a API ao PostgreSQL; e copiar os dados.

## Baixar e testar

1. Baixe o [APK de teste](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/download/apk-latest/ponto-helo.apk) (gerado a cada mudança na `main`) ou uma versão em [Releases](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases).
2. No Android, permita instalar apps desta origem e abra o arquivo.
3. Na tela inicial, toque em **Ver o mapa sem conta**, **Entrar** ou **Criar conta**. Para pedir ajuda, crie uma conta de usuária com CPF; em seguida o app pede o código do disfarce.

Para desenvolver: [`mobile/README.md`](mobile/README.md) e [`backend/README.md`](backend/README.md).

## Pipeline

O workflow [CI e APK](https://github.com/pibicjrlu2026-byte/ponto-Hel-/actions/workflows/ci.yml) roda a cada PR e a cada push na `main`:

1. **App:** tipos, testes com cobertura e regras do Firestore no emulador.
2. **API:** tipos e testes com cobertura.
3. **Banco:** esquema PostgreSQL criado do zero e testado.
4. **Cobertura:** a porcentagem aparece no resumo de cada execução e nos selos acima.
5. **APK:** gerado, conferido contra as [metas de desempenho](docs/desempenho.md) (orçamento de tamanho, sem sourcemaps, sem fontes externas) e publicado na release fixa [`apk-latest`](https://github.com/pibicjrlu2026-byte/ponto-Hel-/releases/tag/apk-latest). Tags `v*` criam uma release versionada.

Cada mudança na `main` também publica a API, o site e o app web na Vercel, pelo workflow [`vercel-production-deploy.yml`](.github/workflows/vercel-production-deploy.yml).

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

- **LGPD:** inventário de dados, prazos de retenção (alertas anonimizados após 12 meses; a rotina diária da API precisa do segredo `CRON_SECRET` configurado na Vercel), direitos das titulares, plano de resposta a incidentes e cuidados com menores em [`docs/lgpd.md`](docs/lgpd.md).
- **Vulnerabilidades:** relate em particular, conforme o [`SECURITY.md`](SECURITY.md). Resposta inicial em até 3 dias úteis.
- **Operação:** segredos e rotação, backup, alertas de erro e revisão de acessos em [`docs/operacao.md`](docs/operacao.md).

## Direitos autorais

© 2026 Equipe Ponto Helô — PIBIC Jr / FAPEAL. **Todos os direitos reservados.** O código está público para transparência e avaliação acadêmica; uso, cópia ou redistribuição dependem de autorização. Veja [LICENSE](LICENSE).
