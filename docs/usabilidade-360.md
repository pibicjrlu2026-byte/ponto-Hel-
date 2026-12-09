# Teste 360 de usabilidade e carga cognitiva

Data: 09/12/2026. Versão analisada: branch `fix/entrar-teclado-modo` (PR #194), sobre o APK 0.2.0-dev.123.

## O que foi feito

1. **Percurso completo no emulador** (Maestro, `mobile/maestro/demo.yaml`): primeiro acesso, conta do estabelecimento, formação, código de segurança, alertas, conta da usuária, código do disfarce, mapa, lista de pontos, rota, alerta, contatos, emergência e disfarce.
2. **Análise de tarefas** das funções básicas: 12 da usuária e 8 do estabelecimento. Para cada uma, contamos no código o caminho mais curto: telas, toques, campos e caracteres, decisões, coisas que ela precisa lembrar, palavras a ler e se precisa sair do app.
3. **Medida da carga cognitiva** com dois indicadores, explicados abaixo.
4. **Falhas de sistema**: o que acontece quando o envio de e-mail ou a rede falham no cadastro.

**Limite importante:** isto é uma avaliação analítica (por especialista e por modelo), não um teste com pessoas reais. Ela aponta onde a carga é alta e o que corrigir, mas não substitui o teste com participantes do protocolo no fim deste documento.

## Como a carga foi medida

- **Tempo KLM** (modelo Keystroke-Level, adaptado ao toque): 0,4 s por toque, 0,35 s por caractere digitado, 1,35 s de preparo mental por tela nova e por decisão, leitura a 200 palavras por minuto e 4 s por troca de app. Esperas de rede ficam de fora.
- **ICC, Índice de Carga Cognitiva** (heurístico, quanto menor melhor): decisões × 1 + itens de memória × 2 + telas × 0,5 + campos × 1 + palavras ÷ 50 + troca de app × 2. Faixas: até 6 baixa, até 12 moderada, acima de 12 alta. Memória pesa o dobro porque lembrar sob estresse (código, senha) é o que mais falha.

## Resultados

| Tarefa | Telas | Toques | Campos (caract.) | Decisões | Memória | Palavras | Sai do app | Tempo KLM | ICC | Carga |
|---|---|---|---|---|---|---|---|---|---|---|
| U1 Primeiro acesso (até o mapa) | 9 | 21 | 0 (0) | 3 | 1 | 136 | não | 65 s | 12.2 | alta |
| U2 Abrir o app depois | 2 | 5 | 0 (0) | 0 | 1 | 15 | não | 9 s | 3.3 | baixa |
| U3 Criar conta | 4 | 8 | 3 (29) | 2 | 1 | 70 | não | 42 s | 10.4 | moderada |
| U4 Entrar | 2 | 4 | 2 (19) | 0 | 2 | 13 | não | 15 s | 7.3 | moderada |
| U5 Ponto mais próximo e detalhes | 2 | 1 | 0 (0) | 1 | 0 | 50 | não | 19 s | 3.0 | baixa |
| U6 Iniciar a rota | 2 | 1 | 0 (0) | 0 | 0 | 20 | não | 9 s | 1.4 | baixa |
| U7 Enviar alerta | 3 | 3 | 0 (0) | 1 | 0 | 45 | não | 20 s | 3.4 | baixa |
| U8 Adicionar contato (lado dela) | 5 | 7 | 0 (0) | 2 | 0 | 75 | sim | 39 s | 8.0 | moderada |
| U9 Histórico de alertas | 3 | 2 | 0 (0) | 0 | 0 | 25 | não | 12 s | 2.0 | baixa |
| U10 Ligar 190 | 3 | 2 | 0 (0) | 1 | 0 | 20 | sim | 16 s | 4.9 | baixa |
| U11 Saída rápida | 2 | 1 | 0 (0) | 0 | 0 | 0 | não | 3 s | 1.0 | baixa |
| U12 Recuperar senha | 8 | 13 | 5 (46) | 1 | 2 | 90 | sim | 64 s | 17.8 | alta |
| C1 Primeiro acesso | 5 | 5 | 0 (0) | 1 | 0 | 80 | não | 34 s | 5.1 | baixa |
| C2 Criar conta (e-mail funcionando) | 6 | 9 | 5 (70) | 3 | 2 | 117 | sim | 79 s | 19.3 | alta |
| C2b Criar conta (e-mail fora do ar) | 4 | 8 | 4 (64) | 3 | 1 | 110 | não | 68 s | 13.2 | alta |
| C3 Entrar | 2 | 3 | 2 (22) | 0 | 2 | 18 | não | 17 s | 7.4 | moderada |
| C4 Cadastrar o ponto | 3 | 9 | 2 (18) | 4 | 1 | 110 | não | 52 s | 11.7 | moderada |
| C5 Formação | 19 | 41 | 0 (0) | 11 | 0 | 860 | não | 315 s | 37.7 | alta |
| C6 Alertas recebidos | 1 | 0 | 0 (0) | 0 | 0 | 10 | não | 4 s | 0.7 | baixa |
| C7 Código de segurança | 1 | 0 | 0 (0) | 0 | 0 | 25 | não | 9 s | 1.0 | baixa |
| C8 Trocar e-mail | 3 | 8 | 3 (36) | 0 | 2 | 95 | sim | 52 s | 12.4 | alta |

### Leitura dos números

- **As funções de socorro têm carga baixa:** enviar alerta (ICC 3,4, cerca de 20 s), ligar 190 (4,9), saída rápida (1,0), ver o ponto mais próximo (3,0) e abrir o app pela calculadora (3,3, 5 toques). É o que mais importa no momento de risco.
- **A carga alta está nas tarefas de uma vez só:** primeiro acesso da usuária (12,2), criar a conta do estabelecimento (19,3), trocar e-mail (12,4) e recuperar a senha (17,8). Recuperar a senha é o pior caso da usuária: sai do app duas vezes e só funciona se ela tiver cadastrado um e-mail antes.
- **A formação é a tarefa mais pesada do app** (ICC 37,7, cerca de 5 min, 41 toques, cerca de 860 palavras e 11 decisões). É esperado, porque é um treinamento, mas vale dividir em sessões e cortar texto.
- **Primeiro acesso da usuária:** 15 dos 21 toques são o código digitado três vezes (criar, repetir e entrar, issue #180). Com o código de 2 teclas agora permitido, esses toques caem de 15 para 9.

## Problemas encontrados e o que foi feito

| # | Problema | Gravidade | Situação |
|---|---|---|---|
| 1 | Abrir "Lista e filtros dos pontos" **fechava o app** no Android: o leitor de horários usava grupos nomeados de expressão regular, que o Hermes não preenche. Achado na gravação no emulador; os testes em Node não pegavam. | crítica | Corrigido, com teste que barra grupos nomeados no código. |
| 2 | Estabelecimento que se cadastrou com **CPF não conseguia cadastrar o ponto** (o formulário exigia CNPJ). | crítica | Corrigido: CNPJ opcional ("se tiver"); se vier, precisa ser válido. A equipe confere o ponto antes de liberar. |
| 3 | **Envio de e-mail fora do ar** deixava o estabelecimento preso em "Confirme seu e-mail", só com "Sair". | crítica | Corrigido: "Fazer isso depois" entra no app. Só enviar o cadastro do ponto continua pedindo o e-mail confirmado. Configurar o envio: issue #193. |
| 4 | **Cadastro que parava no meio** (rede caiu entre criar o login e gravar o perfil) travava o documento em "Já existe uma conta". | alta | Corrigido: criar de novo com a mesma senha retoma o cadastro. Logado sem perfil agora mostra "Tentar de novo", "Criar conta de novo" e "Sair", em vez de carregar para sempre. |
| 5 | **Botão de alerta sumia sem login**, sem explicação, embora o tour prometa "ajuda em um toque". | alta | Corrigido: sem login aparece "Entre para avisar ponto e contatos". O botão de alerta virou o botão principal da tela. |
| 6 | Estabelecimento podia ver o mapa sem entrar. | média | Corrigido: no celular do estabelecimento o app abre no Entrar. |
| 7 | Teclado cobria os campos de senha e e-mail. | média | Corrigido em todas as telas de formulário. |
| 8 | Criar conta perguntava de novo "usuária ou estabelecimento". | média | Corrigido: vale a escolha do primeiro acesso. |
| 9 | Regra da senha só aparecia depois do erro; regras do código do disfarce idem. | média | Corrigido: a dica aparece no campo e na calculadora. |
| 10 | Fim da formação dizia "agora é um Ponto de Apoio Certificado" antes da aprovação, com jargão ("protocolo", "índice mínimo", "vítima"). | média | Corrigido: "O selo aparece no mapa quando a equipe do projeto aprovar o ponto." |
| 11 | Código do disfarce exigia 4 teclas e recusava repetidos. | média | Corrigido: 2 a 12 teclas, repetidos valem. Sequências (123), 190 e 180 continuam recusados. |
| 12 | Recuperar a senha da usuária quase nunca funciona: o cadastro não pede e-mail e não há contato da equipe (`TEAM_CONTACT` vazio). | alta | **Pendente.** Sugestão: pedir um e-mail opcional no fim do cadastro e preencher o contato da equipe. |
| 13 | Depois de 5 códigos errados a calculadora trava de 30 a 120 s sem dar sinal; ela não distingue erro de bloqueio. | média | **Pendente.** É uma escolha de sigilo; avaliar um sinal discreto (por exemplo, o visor mostrar "Erro"). |
| 14 | Saída rápida é um ícone sem rótulo, e os atalhos 190 e 180 só aparecem em "Como funciona". | média | **Pendente.** Sugestão: um slide no tour. |
| 15 | Adicionar contato não termina no celular dela: a pessoa precisa do app, de uma conta e aceitar o convite. A mensagem compartilhada é só "Código: …". | média | **Pendente.** Sugestão: texto com o passo a passo e o link do APK. |
| 16 | Formação pesada: 41 toques, 860 palavras, dois "Concluir" seguidos. | média | **Pendente.** Sugestão: lições mais curtas e um só "Concluir". |
| 17 | Formulário do ponto avisa erro e sucesso só no fim da tela. | baixa | **Pendente.** |
| 18 | Nomes diferentes para a mesma coisa: Ponto Helô, Ponto de Acolhimento, Ponto de Apoio; "e-mail de recuperação" e "e-mail do estabelecimento". | baixa | **Pendente.** Escolher um nome de cada. |

## Cadastro com falhas de sistema

| Falha | Antes | Agora |
|---|---|---|
| Envio de e-mail fora do ar (503) | Conta criada, mas presa em "Confirme seu e-mail" | Conta criada; "Fazer isso depois" entra no app; o envio do ponto espera o e-mail |
| Rede cai entre login e perfil | Login apagado ou, sem rede, documento travado | Criar de novo retoma; testes em `signUpResume.test.ts` |
| Perfil não carrega | Carregando para sempre (estabelecimento) | Tela com "Tentar de novo", "Criar conta de novo" e "Sair" |
| Sem internet no cadastro | "Sem conexão com a internet." | Igual (mensagem clara) |

A usuária não depende de e-mail para criar a conta.

## Protocolo para o teste com pessoas (próximo passo)

Para confirmar estes números com quem vai usar o app:

- **Participantes:** 5 mulheres e 5 pessoas de estabelecimentos do território, com o termo de consentimento do projeto. Nada de nomes nos registros: código P01, P02…
- **Tarefas:** as 20 deste documento, num celular de teste com contas de teste. O alerta vai só para contatos de teste.
- **Medidas por tarefa:** conseguiu ou não, tempo, erros, pedidos de ajuda e NASA-TLX simplificado (6 escalas de 0 a 10). No fim, SUS (10 perguntas).
- **Metas:** funções de socorro (U2, U5, U7, U10, U11) com 100% de sucesso, sem ajuda e em menos de 30 s; SUS de 70 ou mais.
