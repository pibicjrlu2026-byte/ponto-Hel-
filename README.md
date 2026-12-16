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
<img src="mobile/docs/telas/demo.gif" alt="Duas telas lado a lado: a usuária abre a calculadora, pede ajuda e segue a rota; o ponto recebe o alerta, confirma e conclui o acolhimento" width="520">

**Um pedido de ajuda, dos dois lados:** à esquerda, a usuária; à direita, o ponto de acolhimento. [Ver em vídeo](mobile/docs/telas/demo.mp4) (49 s, sem áudio).
</div>

> **Sobre as imagens:** feitas em 16/12/2026 com o app rodando localmente no navegador, em tamanho de celular. Pessoas, pontos, documentos e números são fictícios. O app Android usa as mesmas telas. Nos prints com mapa, o fundo ainda é o do OpenStreetMap; o app agora usa só o Google Maps.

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

- [1. Primeiro acesso e mapa sem conta](#1-primeiro-acesso-e-mapa-sem-conta)
- [2. Entrar e recuperar a senha](#2-entrar-e-recuperar-a-senha)
- [3. Usuária cria a conta e o disfarce](#3-usuária-cria-a-conta-e-o-disfarce)
- [4. Usuária encontra um ponto](#4-usuária-encontra-um-ponto)
- [5. Usuária pede ajuda e chega ao ponto](#5-usuária-pede-ajuda-e-chega-ao-ponto)
- [6. Usuária cancela o alerta](#6-usuária-cancela-o-alerta)
- [7. Usuária cuida da conta e da privacidade](#7-usuária-cuida-da-conta-e-da-privacidade)
- [8. Ponto de acolhimento se cadastra](#8-ponto-de-acolhimento-se-cadastra)
- [9. Ponto faz a formação básica](#9-ponto-faz-a-formação-básica)
- [10. Ponto recebe e acolhe](#10-ponto-recebe-e-acolhe)
- [11. Pesquisadora cadastra pontos](#11-pesquisadora-cadastra-pontos)
- [12. Equipe cuida da formação](#12-equipe-cuida-da-formação)
- [13. Administração aprova e gerencia pontos](#13-administração-aprova-e-gerencia-pontos)
- [14. Administração acompanha relatórios e métricas](#14-administração-acompanha-relatórios-e-métricas)
- [15. Administração gerencia contas e acessos](#15-administração-gerencia-contas-e-acessos)
- [16. Transparência e modo escuro](#16-transparência-e-modo-escuro)
- [Site e mapa na web](#site-e-mapa-na-web)

#### 1. Primeiro acesso e mapa sem conta

*Como pessoa que acabou de abrir o app, quero entrar, criar minha conta ou só ver o mapa.* A tela inicial tem Entrar, Criar conta, Ver o mapa sem conta e o botão do 190. Na primeira visita ao mapa, três dicas mostram onde tocar. Quem não tem conta vê os pontos, os detalhes e a rota a pé.

| Aviso de privacidade | Tela inicial | Dicas do mapa | Mapa | Lista de pontos |
|---|---|---|---|---|
| <img src="mobile/docs/telas/abrir-01-aviso-cookies.jpg" width="150" alt="Tela inicial do app web com o aviso de privacidade"> | <img src="mobile/docs/telas/abrir-02-inicio.jpg" width="150" alt="Tela inicial com Entrar, Criar conta, Ver o mapa sem conta e ligar 190"> | <img src="mobile/docs/telas/abrir-03-tour-mapa.jpg" width="150" alt="Dica do mapa na primeira visita"> | <img src="mobile/docs/telas/abrir-04-mapa.jpg" width="150" alt="Mapa público com os pontos de acolhimento"> | <img src="mobile/docs/telas/abrir-05-lista.jpg" width="150" alt="Lista de pontos por distância, com filtros"> |

#### 2. Entrar e recuperar a senha

*Como pessoa que já tem conta, quero usar um único formulário.* O Entrar pede CPF ou CNPJ e senha. O servidor reconhece o tipo da conta depois da senha, então ninguém escolhe perfil antes.

| Entrar | Esqueci a senha | Link vencido |
|---|---|---|
| <img src="mobile/docs/telas/entrar-01-entrar.jpg" width="150" alt="Entrar com CPF ou CNPJ e senha"> | <img src="mobile/docs/telas/entrar-02-esqueci-senha.jpg" width="150" alt="Pedido do link para criar outra senha"> | <img src="mobile/docs/telas/entrar-03-cel-redefinir.jpg" width="150" alt="Página de nova senha avisando que o link não vale mais"> |

#### 3. Usuária cria a conta e o disfarce

*Como usuária, quero que o app pareça uma calculadora para ninguém saber que eu o uso.* Primeiro ela escolhe o tipo de conta e informa nome, CPF e senha. Depois cria o código na própria calculadora, repete para conferir e aprende na prática as duas ações que importam: esconder o app e recuperar o acesso se esquecer o código. Daí em diante o app abre como calculadora e só mostra o mapa com o código seguido de "=". No Android, o nome e o ícone fora do app também são de calculadora.

| Tipo de conta | Dados | Criar o código | Repetir | Esconder o app |
|---|---|---|---|---|
| <img src="mobile/docs/telas/conta-usuaria-01-criar-tipo.jpg" width="150" alt="Escolha entre ponto de acolhimento e usuária"> | <img src="mobile/docs/telas/conta-usuaria-02-cadastro-preenchido.jpg" width="150" alt="Cadastro de usuária com nome, CPF, senha e termos"> | <img src="mobile/docs/telas/conta-usuaria-03-crie-codigo.jpg" width="150" alt="Criação do código na calculadora"> | <img src="mobile/docs/telas/conta-usuaria-04-repita.jpg" width="150" alt="Código digitado de novo para conferir"> | <img src="mobile/docs/telas/conta-usuaria-05-licao-esconder.jpg" width="150" alt="Lição: tocar no botão da calculadora para esconder o app"> |

| Se esquecer | App disfarçado | Boas-vindas | Ajuda em um toque | Disfarce |
|---|---|---|---|---|
| <img src="mobile/docs/telas/conta-usuaria-06-licao-esquecer.jpg" width="150" alt="Lição: segurar a tecla C até encher"> | <img src="mobile/docs/telas/conta-usuaria-07-calculadora.jpg" width="150" alt="App aberto como calculadora"> | <img src="mobile/docs/telas/conta-usuaria-08-boas-vindas.jpg" width="150" alt="Primeiro passo do tour da usuária"> | <img src="mobile/docs/telas/conta-usuaria-09-tour.jpg" width="150" alt="Tour explica que o alerta vai para o ponto mais perto e para os contatos"> | <img src="mobile/docs/telas/conta-usuaria-10-tour.jpg" width="150" alt="Tour explica que só o código mostra o mapa"> |

#### 4. Usuária encontra um ponto

*Como usuária, quero saber qual ponto está perto e se ele está preparado.* O mapa e a lista mostram só pontos aprovados e com a formação em dia. Nos detalhes ela vê endereço, horário e telefone, e pode traçar a rota, escolher o ponto ou avaliar.

| Mapa | Detalhes | Ponto escolhido |
|---|---|---|
| <img src="mobile/docs/telas/escolher-01-mapa.jpg" width="150" alt="Mapa com a posição dela, Gerar alerta de ajuda e ligar 190"> | <img src="mobile/docs/telas/escolher-02-detalhes.jpg" width="150" alt="Detalhes do ponto com selo, endereço, horário e Me leve até lá"> | <img src="mobile/docs/telas/escolher-03-ponto-escolhido.jpg" width="150" alt="Mapa com o ponto escolhido e a distância"> |

#### 5. Usuária pede ajuda e chega ao ponto

*Como usuária, quero avisar o ponto e meus contatos com um toque e saber que fui recebida.* O app confirma antes de enviar e diz quem vai ser avisado. Com o alerta ativo, o painel mostra se o ponto confirmou, o código para dizer ao chegar e a próxima virada da rota. Ao chegar, ela toca em **Estou em segurança (finalizar)** e pode avaliar o atendimento. O 190 fica sempre à mão.

| Confirmar | Alerta enviado | Ponto confirmou | No caminho | Chegou |
|---|---|---|---|---|
| <img src="mobile/docs/telas/pedir-ajuda-01-confirmar-alerta.jpg" width="150" alt="Confirmação com o nome do ponto e a quantidade de contatos avisados"> | <img src="mobile/docs/telas/pedir-ajuda-02-alerta-enviado.jpg" width="150" alt="Alerta enviado, código de segurança e rota"> | <img src="mobile/docs/telas/pedir-ajuda-03-ponto-confirmou.jpg" width="150" alt="Aviso de que o ponto confirmou e espera por ela"> | <img src="mobile/docs/telas/pedir-ajuda-04-no-caminho.jpg" width="150" alt="Rota a pé com a próxima virada"> | <img src="mobile/docs/telas/pedir-ajuda-05-chegou.jpg" width="150" alt="Aviso de chegada e o botão Estou em segurança"> |

| Encerrado | Contato avisado | Ligar 190 |
|---|---|---|
| <img src="mobile/docs/telas/pedir-ajuda-06-finalizado.jpg" width="150" alt="Alerta encerrado e avaliação com estrelas"> | <img src="mobile/docs/telas/pedir-ajuda-07-contato-recebe.jpg" width="150" alt="Contato de confiança recebe o alerta e vê onde ela está"> | <img src="mobile/docs/telas/pedir-ajuda-08-190.jpg" width="150" alt="Confirmação antes de abrir o discador com o 190"> |

#### 6. Usuária cancela o alerta

*Como usuária, quero cancelar um alerta enviado sem querer.* Ao cancelar, o ponto e os contatos param de ver onde ela está. Ela pode dizer o motivo. Sem justificativa, a administração vê o endereço do alerta, sem saber quem pediu.

| Confirmar | Motivo | Motivo escolhido |
|---|---|---|
| <img src="mobile/docs/telas/cancelar-01-cancelar.jpg" width="150" alt="Confirmação do cancelamento e o que acontece sem justificativa"> | <img src="mobile/docs/telas/cancelar-02-justificar.jpg" width="150" alt="Alerta cancelado com opções de motivo"> | <img src="mobile/docs/telas/cancelar-03-justificativa.jpg" width="150" alt="Motivo Toquei sem querer selecionado"> |

#### 7. Usuária cuida da conta e da privacidade

*Como usuária, quero controlar meus contatos, meus dados e o que fica guardado.* Pelo Perfil ela convida contatos de confiança, vê o histórico, encerra o acesso de outros aparelhos, troca o código do disfarce, apaga o histórico ou exclui a conta. Quem esquece o código segura o C na calculadora e entra com CPF e senha para criar outro.

| Perfil | Dados da conta | Trocar senha | E-mail de recuperação | Aparelhos conectados |
|---|---|---|---|---|
| <img src="mobile/docs/telas/perfil-usuaria-01-perfil.jpg" width="150" alt="Perfil da usuária com conta, app e privacidade"> | <img src="mobile/docs/telas/perfil-usuaria-02-dados.jpg" width="150" alt="Nome, CPF protegido, acesso e exclusão da conta"> | <img src="mobile/docs/telas/perfil-usuaria-03-trocar-senha.jpg" width="150" alt="Formulário para trocar a senha"> | <img src="mobile/docs/telas/perfil-usuaria-04-email.jpg" width="150" alt="E-mail opcional para recuperar a senha"> | <img src="mobile/docs/telas/perfil-usuaria-05-aparelhos.jpg" width="150" alt="Lista de aparelhos onde a conta está aberta"> |

| Contatos | Convite | Histórico | Avaliar | Avaliação enviada |
|---|---|---|---|---|
| <img src="mobile/docs/telas/perfil-usuaria-06-contatos.jpg" width="150" alt="Contatos de confiança e campo para aceitar convite"> | <img src="mobile/docs/telas/perfil-usuaria-07-convite.jpg" width="150" alt="Código de convite válido por 48 horas"> | <img src="mobile/docs/telas/perfil-usuaria-08-historico.jpg" width="150" alt="Alertas enviados e como cada um terminou"> | <img src="mobile/docs/telas/perfil-usuaria-09-avaliar.jpg" width="150" alt="Avaliação do ponto com estrelas e comentário"> | <img src="mobile/docs/telas/perfil-usuaria-10-avaliado.jpg" width="150" alt="Agradecimento pela avaliação"> |

| Trocar o código | Esqueci o código | Limpar histórico | Sair | Excluir conta |
|---|---|---|---|---|
| <img src="mobile/docs/telas/perfil-usuaria-11-trocar-codigo.jpg" width="150" alt="Pedido do código atual na calculadora"> | <img src="mobile/docs/telas/perfil-usuaria-12-esqueceu-codigo.jpg" width="150" alt="Recomeçar com CPF e senha"> | <img src="mobile/docs/telas/perfil-usuaria-13-limpar.jpg" width="150" alt="Confirmação para limpar o histórico"> | <img src="mobile/docs/telas/perfil-usuaria-14-sair.jpg" width="150" alt="Confirmação para sair da conta"> | <img src="mobile/docs/telas/perfil-usuaria-15-excluir.jpg" width="150" alt="Confirmação para excluir a conta"> |

#### 8. Ponto de acolhimento se cadastra

*Como estabelecimento, quero cadastrar meu ponto e saber o que falta para aparecer no mapa.* O cadastro pede nome, CNPJ ou CPF, endereço, e-mail e senha. O tour explica a aprovação, o alerta discreto e a formação. Enquanto a equipe confere, o Início lista o que falta.

| Cadastro | Enviar | Aprovação | Alerta discreto | Formação |
|---|---|---|---|---|
| <img src="mobile/docs/telas/conta-ponto-01-cadastro.jpg" width="150" alt="Cadastro do ponto de acolhimento vazio"> | <img src="mobile/docs/telas/conta-ponto-02-cadastro-preenchido.jpg" width="150" alt="Cadastro do ponto preenchido com os termos aceitos"> | <img src="mobile/docs/telas/conta-ponto-03-tour1.jpg" width="150" alt="Tour: a administração confere antes de o ponto aparecer no mapa"> | <img src="mobile/docs/telas/conta-ponto-04-tour2.jpg" width="150" alt="Tour: alerta só com vibração e código de segurança"> | <img src="mobile/docs/telas/conta-ponto-05-tour3.jpg" width="150" alt="Tour: formação, selo e prazo de 48 horas"> |

| Em análise | Completar dados | Perfil |
|---|---|---|
| <img src="mobile/docs/telas/conta-ponto-06-inicio-pendente.jpg" width="150" alt="Início do ponto em análise, com o que falta informar"> | <img src="mobile/docs/telas/conta-ponto-07-dados-ponto.jpg" width="150" alt="Dados do ponto: atividade, telefone, equipe e horário"> | <img src="mobile/docs/telas/conta-ponto-08-perfil-pendente.jpg" width="150" alt="Perfil do ponto de acolhimento"> |

#### 9. Ponto faz a formação básica

*Como estabelecimento, quero concluir o protocolo de acolhimento para meu ponto aparecer no mapa.* São fases curtas em formato de jogo, cada uma com seu emblema. Cada resposta traz a explicação na hora, e a nota final é calculada no servidor. Ao passar, o ponto ganha o selo. A cada versão nova, quem estava em dia tem **48 horas** para atualizar sem sair do mapa.

| Começar | Lição | Pergunta | Acerto | Erro |
|---|---|---|---|---|
| <img src="mobile/docs/telas/formacao-01-formacao.jpg" width="150" alt="Formação básica com 7 fases e 20 perguntas"> | <img src="mobile/docs/telas/formacao-02-licao.jpg" width="150" alt="Lição sobre o aviso e o código de segurança"> | <img src="mobile/docs/telas/formacao-03-pergunta.jpg" width="150" alt="Pergunta com três respostas"> | <img src="mobile/docs/telas/formacao-04-acerto.jpg" width="150" alt="Resposta certa com a explicação"> | <img src="mobile/docs/telas/formacao-05-erro.jpg" width="150" alt="Resposta errada, com a certa destacada"> |

| Resultado | Em dia |
|---|---|
| <img src="mobile/docs/telas/formacao-06-resultado.jpg" width="150" alt="Formação concluída com nota, emblemas e selo"> | <img src="mobile/docs/telas/formacao-07-formacao-em-dia.jpg" width="150" alt="Formação em dia com o histórico"> |

#### 10. Ponto recebe e acolhe

*Como estabelecimento, quero ser avisado de forma discreta e ter certeza de que estou falando com quem pediu ajuda.* O alerta chega só com vibração, sem o nome dela. O código de segurança muda sozinho e aparece para os dois lados: ela diz, o ponto confere. O atendimento segue em etapas: confirmar o recebimento, registrar a chegada e concluir.

| Início | Alerta chegou | Solicitações | Preparar | Concluir |
|---|---|---|---|---|
| <img src="mobile/docs/telas/atender-01-inicio.jpg" width="150" alt="Início do ponto com números e código de segurança"> | <img src="mobile/docs/telas/atender-02-alerta-chegou.jpg" width="150" alt="Novo alerta de acolhimento com a distância e o código"> | <img src="mobile/docs/telas/atender-03-solicitacoes.jpg" width="150" alt="Solicitações em aberto com o suporte emergencial 190"> | <img src="mobile/docs/telas/atender-04-preparar.jpg" width="150" alt="Lista de preparação e botão Registrar chegada dela"> | <img src="mobile/docs/telas/atender-05-concluir.jpg" width="150" alt="Registro de como terminou e Concluir acolhimento"> |

| Concluídas | Perfil | Mudar dados | Como atender |
|---|---|---|---|
| <img src="mobile/docs/telas/atender-06-concluidas.jpg" width="150" alt="Atendimentos finalizados, sem o nome dela"> | <img src="mobile/docs/telas/atender-07-perfil.jpg" width="150" alt="Perfil do ponto ativo"> | <img src="mobile/docs/telas/atender-08-dados.jpg" width="150" alt="Dados do ponto aprovado: mudanças passam por revisão"> | <img src="mobile/docs/telas/atender-09-como-atender.jpg" width="150" alt="Guia rápido Como atender"> |

#### 11. Pesquisadora cadastra pontos

*Como pesquisadora, quero cadastrar pontos em campo sem perder o que já preenchi.* O cadastro tem 6 etapas, com rascunho salvo para continuar depois. Com o CNPJ, o ponto já recebe login e a senha do primeiro acesso (escondida no print). A administração aprova.

| Tour | Meus pontos | Todos | Ficha | 1. Identificação |
|---|---|---|---|---|
| <img src="mobile/docs/telas/pesquisadora-01-tour.jpg" width="150" alt="Tour da pesquisadora: cadastre pontos"> | <img src="mobile/docs/telas/pesquisadora-02-pontos.jpg" width="150" alt="Pontos cadastrados pela pesquisadora, com rascunho"> | <img src="mobile/docs/telas/pesquisadora-03-todos.jpg" width="150" alt="Lista com todos os pontos"> | <img src="mobile/docs/telas/pesquisadora-04-ficha.jpg" width="150" alt="Ficha do ponto com a opção de gerar acesso"> | <img src="mobile/docs/telas/pesquisadora-05-etapa1.jpg" width="150" alt="Etapa 1: nome, tipo de comércio e CNPJ"> |

| 2. Endereço | 3. Contato | 4. Horário | 5. Equipe | 6. Revisão |
|---|---|---|---|---|
| <img src="mobile/docs/telas/pesquisadora-06-etapa.jpg" width="150" alt="Etapa 2: endereço e localização"> | <img src="mobile/docs/telas/pesquisadora-07-etapa.jpg" width="150" alt="Etapa 3: telefone e e-mail"> | <img src="mobile/docs/telas/pesquisadora-08-etapa.jpg" width="150" alt="Etapa 4: dias e horário de funcionamento"> | <img src="mobile/docs/telas/pesquisadora-09-etapa.jpg" width="150" alt="Etapa 5: pessoas, mulheres na equipe e adesão"> | <img src="mobile/docs/telas/pesquisadora-10-etapa.jpg" width="150" alt="Etapa 6: conferir antes de enviar"> |

| Enviado | Perfil |
|---|---|
| <img src="mobile/docs/telas/pesquisadora-11-concluido.jpg" width="150" alt="Cadastro enviado com o acesso do ponto e a senha escondida"> | <img src="mobile/docs/telas/pesquisadora-12-perfil.jpg" width="150" alt="Perfil da pesquisadora"> |

#### 12. Equipe cuida da formação

*Como pesquisadora ou administradora, quero escrever e atualizar os protocolos.* Cada protocolo tem módulos, perguntas com a resposta certa marcada, emblemas e os textos do selo. Relançar cria uma versão nova e avisa os pontos.

| Protocolos | Editar | Pergunta | Emblema | Textos e selo |
|---|---|---|---|---|
| <img src="mobile/docs/telas/protocolos-01-protocolos.jpg" width="150" alt="Protocolo no ar com 7 módulos e 20 perguntas"> | <img src="mobile/docs/telas/protocolos-02-protocolo.jpg" width="150" alt="Edição do protocolo e dos módulos"> | <img src="mobile/docs/telas/protocolos-03-pergunta.jpg" width="150" alt="Edição de uma pergunta com a resposta certa marcada"> | <img src="mobile/docs/telas/protocolos-04-emblema.jpg" width="150" alt="Escolha do emblema do módulo e perguntas"> | <img src="mobile/docs/telas/protocolos-05-selo.jpg" width="150" alt="Textos que o ponto lê durante a formação e ao terminar"> |

| Novo | Relançar |
|---|---|
| <img src="mobile/docs/telas/protocolos-06-novo-protocolo.jpg" width="150" alt="Cadastro de um protocolo novo, em branco ou como cópia"> | <img src="mobile/docs/telas/protocolos-07-relancar.jpg" width="150" alt="Confirmação para relançar o protocolo"> |

#### 13. Administração aprova e gerencia pontos

*Como administradora, quero conferir cada ponto antes de ele aparecer no mapa.* A lista reúne cadastros do próprio ponto e da equipe. Quando um ponto aprovado muda os dados, a administração compara o antes e o depois, e o mapa só muda com a aprovação.

| Pontos | Conferir | Validar | Revisar edição | Editar ponto |
|---|---|---|---|---|
| <img src="mobile/docs/telas/administracao-01-pontos.jpg" width="150" alt="Lista de pontos da administração com aviso de atividade suspeita"> | <img src="mobile/docs/telas/administracao-02-validar.jpg" width="150" alt="Ficha de um cadastro pendente"> | <img src="mobile/docs/telas/administracao-03-confirmar.jpg" width="150" alt="Confirmação para validar o cadastro"> | <img src="mobile/docs/telas/administracao-04-edicao.jpg" width="150" alt="Comparação do telefone e do horário antes e depois"> | <img src="mobile/docs/telas/administracao-05-editar.jpg" width="150" alt="Edição de um ponto ativo no mapa"> |

| Histórico |
|---|
| <img src="mobile/docs/telas/administracao-06-historico.jpg" width="150" alt="Formação, avaliação e histórico do ponto"> |

#### 14. Administração acompanha relatórios e métricas

*Como administradora, quero entender como a rede está funcionando.* Os relatórios descrevem os pontos. As métricas são separadas por assunto: alertas, formação, uso do app e sistema. Cada gráfico tem uma explicação e pode ser baixado como imagem. Alertas cancelados sem justificativa aparecem para revisão; o app não envia nada à polícia sozinho.

| Atividades suspeitas | Alertas | Formação | Uso do app | Sistema |
|---|---|---|---|---|
| <img src="mobile/docs/telas/metricas-01-suspeitas.jpg" width="150" alt="Alerta cancelado sem justificativa, para revisão da equipe"> | <img src="mobile/docs/telas/metricas-02-metricas-alertas.jpg" width="150" alt="Pedidos de ajuda por dia e como terminaram"> | <img src="mobile/docs/telas/metricas-03-metricas-formacao.jpg" width="150" alt="Formações concluídas por dia"> | <img src="mobile/docs/telas/metricas-04-metricas-uso.jpg" width="150" alt="Contas e aberturas do mapa por dia"> | <img src="mobile/docs/telas/metricas-05-metricas-sistema.jpg" width="150" alt="Saúde do sistema com falhas e ações concluídas"> |

| Explicação | Relatórios | Situação e tipos | Adesão e horário | Exportar |
|---|---|---|---|---|
| <img src="mobile/docs/telas/metricas-06-ajuda-grafico.jpg" width="150" alt="O que o gráfico mostra, como ler e cuidados"> | <img src="mobile/docs/telas/metricas-07-relatorios.jpg" width="150" alt="Filtros e cadastros por mês"> | <img src="mobile/docs/telas/metricas-08-relatorios.jpg" width="150" alt="Gráficos de situação e tipo de comércio"> | <img src="mobile/docs/telas/metricas-09-relatorios.jpg" width="150" alt="Gráficos de adesão, horário e equipe"> | <img src="mobile/docs/telas/metricas-10-exportar.jpg" width="150" alt="Pontos por bairro e botão Exportar base territorial"> |

#### 15. Administração gerencia contas e acessos

*Como administradora, quero dar acesso à equipe sem compartilhar senha.* A lista permite corrigir dados, mudar o nível de acesso e desativar contas. O código de acesso é de uso único: a pessoa informa no cadastro ou depois, em **Perfil › Outros acessos**.

| Usuárias | Editar | Acessos | Gerar código | Código pronto |
|---|---|---|---|---|
| <img src="mobile/docs/telas/usuarias-01-usuarias.jpg" width="150" alt="Lista de contas com filtros"> | <img src="mobile/docs/telas/usuarias-02-editar-usuaria.jpg" width="150" alt="Edição de conta e nível de acesso"> | <img src="mobile/docs/telas/usuarias-03-acessos.jpg" width="150" alt="Códigos de acesso da equipe"> | <img src="mobile/docs/telas/usuarias-04-confirmar-codigo.jpg" width="150" alt="Confirmação para gerar um código de pesquisadora"> | <img src="mobile/docs/telas/usuarias-05-codigo.jpg" width="150" alt="Código de exemplo, de uso único e válido por sete dias"> |

| Usar no cadastro | Usar depois | Perfil |
|---|---|---|
| <img src="mobile/docs/telas/usuarias-06-cadastro-codigo.jpg" width="150" alt="Campo do código de acesso no cadastro"> | <img src="mobile/docs/telas/usuarias-07-outros-acessos.jpg" width="150" alt="Código de acesso em Outros acessos, no Perfil"> | <img src="mobile/docs/telas/usuarias-08-perfil.jpg" width="150" alt="Perfil da administradora"> |

#### 16. Transparência e modo escuro

*Como qualquer pessoa, quero saber o que o app faz com meus dados e usá-lo de forma confortável.* A tela Sobre mostra a versão, as permissões e os links de privacidade, termos e acessibilidade. O modo escuro acompanha o aparelho.

| Sobre | Link inválido | Mapa escuro | Perfil escuro |
|---|---|---|---|
| <img src="mobile/docs/telas/sobre-01-sobre.jpg" width="150" alt="Versão, permissões e links de transparência"> | <img src="mobile/docs/telas/sobre-02-nao-encontrada.jpg" width="150" alt="Tela não encontrada"> | <img src="mobile/docs/telas/sobre-03-escuro-mapa.jpg" width="150" alt="Mapa no modo escuro"> | <img src="mobile/docs/telas/sobre-04-escuro-perfil.jpg" width="150" alt="Perfil no modo escuro"> |

**Todo mundo fica na versão mais nova.** *Como pessoa usando o app, quero saber quando há atualização.* Se o APK instalado estiver atrás da última release do repositório, o app mostra **Atualização pendente** com o botão para baixar. O app web confere a versão no servidor: ao abrir, limpa o cache e recarrega sozinho; com o app já aberto, mostra o aviso com **Atualizar agora**. O aviso nunca aparece na calculadora do disfarce.

Histórias completas, com critérios de aceite: [wiki › Histórias de Usuário](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Hist%C3%B3rias-de-Usu%C3%A1rio).

- **Mapa público** dos pontos aprovados e com formação em dia, sem login, com a linha até o mais próximo. O mapa é sempre o Google Maps; se ele não abrir, a lista continua.
- **Site e mapa na web** ([ponto-helo-api.vercel.app](https://ponto-helo-api.vercel.app/)), sem instalar o app: página inicial com a instalação por aparelho e, em página própria, lista e mapa dos mesmos pontos, ordenados pela distância se a visitante permitir a localização (calculada só no aparelho), com "Como chegar" e o link do APK.
- **App web instalável** ([ponto-helo-api.vercel.app/app](https://ponto-helo-api.vercel.app/app)): versão Expo para Safari/iPhone, com o mesmo login unificado por CPF/CNPJ; o Vercel recompila as telas a cada deploy.
- **Pedido de ajuda** ao ponto mais próximo e aos contatos de confiança, validado no servidor, com notificação push e trajeto compartilhado por 30 minutos.
- **Modo disfarce** (só para a usuária): o app abre como calculadora e só mostra o mapa com o código. No Android, o nome e o ícone fora do app também são neutros.
- **Emblemas da formação**: uma medalha por fase e o emblema mestre "Ponto de Acolhimento Certificado", nos temas claro e escuro.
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

### Site e mapa na web

O site mostra os mesmos pontos, sem instalar nada, e reúne as páginas de orientação e transparência.

| Página inicial | Mapa | Mapa no modo escuro |
|---|---|---|
| <img src="docs/mapa-web/pc-index.jpg" width="260" alt="Página inicial do site no computador"> | <img src="docs/mapa-web/pc-mapa.jpg" width="260" alt="Mapa dos pontos no computador"> | <img src="docs/mapa-web/pce-mapa.jpg" width="260" alt="Mapa dos pontos no modo escuro"> |

| Início | Mapa | Como atender |
|---|---|---|
| <img src="docs/mapa-web/cel-index.jpg" width="150" alt="Página inicial do site no celular"> | <img src="docs/mapa-web/cel-mapa.jpg" width="150" alt="Mapa e busca de pontos no celular"> | <img src="docs/mapa-web/cel-como-atender.jpg" width="150" alt="Guia Como atender para imprimir"> |

| Privacidade | Termos | Acessibilidade |
|---|---|---|
| <img src="docs/mapa-web/cel-privacidade.jpg" width="150" alt="Política de privacidade"> | <img src="docs/mapa-web/cel-termos.jpg" width="150" alt="Termos de uso"> | <img src="docs/mapa-web/cel-acessibilidade.jpg" width="150" alt="Página de acessibilidade"> |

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
