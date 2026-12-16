# Fluxos de uso: usuária e estabelecimento

O app tem dois perfis com histórias diferentes. A tela inicial tem Entrar, Criar conta e Ver o mapa sem conta. Criar conta pergunta primeiro o tipo: ponto de acolhimento ou usuária. A usuária diz se recebeu um código de acesso (um campo só: o servidor reconhece se é de pesquisadora ou da administração). O código do disfarce só é criado depois que a conta de usuária existe. Depois do login, o tipo da conta manda no modo do aparelho (`ModeSync`).

| | Usuária (mulher) | Estabelecimento |
|---|---|---|
| Objetivo | Pedir ajuda rápido e chegar a um lugar seguro | Receber o alerta, acolher e manter a formação em dia |
| Disfarce de calculadora | Sim, com código | Não: abre direto |
| Início | Mapa com **Gerar alerta de ajuda** | **Alertas não atendidos**, auxílios e formação |
| Contatos de confiança | Sim | Não |
| Minha conta | Histórico, contatos, disfarce, limpar histórico | Dados do ponto (solicitações e formação são abas do início) |

## Usuária

**Histórias**
- Como mulher em risco, quero pedir ajuda com um toque, sem escolher nada, para não perder tempo.
- Quero ser levada ao ponto aberto mais perto logo depois de pedir ajuda.
- Quero que o app pareça uma calculadora para quem pegar o meu celular.
- Quero escolher outro ponto quando conheço o lugar, e voltar ao alerta se mudar de ideia.

**Fluxo**
1. Tour → "Eu, para minha segurança" → código do disfarce em **3 fases**, uma ideia por tela:
   1. **Crie seu código** (digitar, "=", repetir).
   2. **Esconder o app:** ela toca no botão de calculadora (a tela só segue com o toque).
   3. **Se esquecer o código:** ela segura o C até o círculo encher (simulação, nada é apagado). Na calculadora de verdade, isso leva a entrar com CPF e senha.
2. O app abre como calculadora. Com o código, mostra o mapa. Na primeira vez: no navegador do celular, como pôr o app na tela inicial; depois, um tour de 3 cartões ("Pular" encerra).
3. Início: **Gerar alerta de ajuda**, **Emergência: ligar 190** e **Ver pontos**. Sem login, o botão leva ao Entrar.
4. Alerta confirmado: vai ao ponto **aberto mais perto** (sem nenhum aberto, o mais perto sem horário informado; por último, o mais perto) e aos contatos. Em seguida a rota a pé até esse ponto começa.
5. **Cancelar alerta:** antes de confirmar, ela lê que sem justificativa o endereço poderá ser enviado à polícia. Depois, escolhe ou escreve o motivo, ou toca em "Não justificar". Cancelamento não tem avaliação. Sem justificativa (na hora ou após 15 minutos), a administração vê o caso em Métricas → **Atividades suspeitas**, com o endereço, e marca "enviado à polícia" ou "descartado".
6. Ponto escolhido (marcador ou lista): cartão com **Me leve até lá** e o alerta passa a ir para ele. **‹ Voltar** desmarca.

## Estabelecimento

**Histórias**
- Como responsável pelo ponto, quero ver na abertura do app só os alertas que ainda pedem ação.
- Quero fazer a formação logo no primeiro acesso, e refazê-la quando quiser.
- Quero ser avisado quando o protocolo mudar.
- Quero acompanhar quantas mulheres o ponto auxiliou.
- Quero editar nome, horário e e-mail do ponto sem complicação.

**Fluxo**
1. Tour → "Meu estabelecimento" → Entrar ou Criar conta (sem disfarce e sem contatos). Se a conta do estabelecimento já está logada no aparelho, o app pula o tour e a criação do código, mesmo que alguém tenha escolhido "Eu, para minha segurança".
2. **Primeiro acesso:** a formação ainda não iniciada abre sozinha (uma vez por abertura do app), com ou sem o ponto cadastrado.
3. Confirma o e-mail do estabelecimento e cadastra o ponto (Dados do ponto). A formação feita antes do cadastro vale: vira o selo do ponto quando ele é cadastrado ou aprovado.
4. Início:
   - **Alertas não atendidos** (novos e em atendimento), com "Estou atendendo" e o encerramento com desfecho. "Histórico de alertas" leva aos encerrados.
   - **Código de segurança** (ponto aprovado): quem pediu ajuda diz o código e a equipe confere.
   - **Auxílios:** atendidas (encerradas com acolhimento ou encaminhamento), aguardando e recebidas em 30 dias.
   - **Formação:** situação e "Fazer/Rever a formação" (pode refazer quantas vezes quiser).
5. Protocolo novo ou relançado: push para a conta do ponto, cartão em destaque no início e lista de formações com as pendentes primeiro. O ponto que já estava em dia continua no mapa por até 48 horas; depois, sai até concluir. Ponto novo faz só a última versão de cada protocolo. O que já foi concluído fica em "Formações concluídas".

## Onde está no código

- Usuária: `mobile/src/app/index.tsx` (`MapScreen`), `features/map/domain/pointFilters.ts` (`nearestOpenPoint`).
- Estabelecimento: `features/partner/components/PartnerHome.tsx`, `features/partner/domain/helpMetrics.ts`.
- Menu por perfil: `features/account/domain/menu.ts`.
- Modo do aparelho e disfarce: `features/onboarding/domain/appMode.ts`.
