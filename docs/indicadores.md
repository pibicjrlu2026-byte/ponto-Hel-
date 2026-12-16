# Indicadores do MVP

Issue #116. Proposta da coordenação, para validar: número de credenciados, adesão, acessos e interações, usabilidade, engajamento e confiabilidade dos dados (Plano §4).

## Onde ver

- **App:** Minha conta → *Indicadores e exportação* (só a equipe). Escolha 7, 30 ou 90 dias ou todo o histórico, e o território.
- **API:** `GET /api/admin/metrics?de=AAAA-MM-DD&ate=AAAA-MM-DD&territorio=<id>` com o token do Firebase de alguém da equipe.

Cada número volta com `formula` e `source` (os mesmos textos desta tabela, gerados de `backend/src/modules/insights/metrics.ts`). Tudo é agregado: nenhum registro individual sai do servidor. Os dias são do fuso do território.

## Indicadores

| id | Indicador | Fórmula | Fonte |
|---|---|---|---|
| `pontos_por_situacao` | Pontos cadastrados por situação (pontos) | Contagem de points por status (pendente, liberado, bloqueado). Situação de hoje; não depende do período. | Firestore points/{id}.status |
| `pontos_no_mapa` | Pontos visíveis no mapa hoje (pontos) | Pontos liberados com a formação em dia ou dentro do prazo de atualização. | Firestore points/{id}.status e points/{id}.training; prazo de 48 h gravado em training.dueAt |
| `pontos_cadastrados_periodo` | Cadastros de estabelecimento no período (pontos) | Pontos com createdAt dentro do período. | Firestore points/{id}.createdAt |
| `credenciamentos_periodo` | Credenciamentos no período (pontos) | Pontos cuja decisão "liberado" mais recente caiu no período. | Firestore points/{id}/decisions (status = liberado, at) |
| `comercios_mapeados` | Comércios mapeados em campo (comércios) | Visitas de campo com visitedAt no período, por situação da validação cruzada. | Firestore mappedShops/{id}.visitedAt e status |
| `taxa_adesao` | Taxa de adesão (mapeados que viraram pontos credenciados) (%) | Comércios mapeados no período ligados a um ponto liberado ÷ comércios mapeados no período × 100. | Firestore mappedShops/{id}.pointUid e points/{pointUid}.status |
| `formacoes` | Provas da formação no período (provas) | Eventos "concluida" (aprovada) e "reprovada" da trilha de formação no período. | Firestore points/{id}/trainingEvents (type, at) |
| `taxa_aprovacao_formacao` | Aprovação na formação (%) | Provas aprovadas ÷ provas enviadas no período × 100. | Firestore points/{id}/trainingEvents |
| `pedidos_de_ajuda` | Pedidos de ajuda (pedidos) | Pedidos distintos no período (o mesmo pedido para o ponto e para contatos conta uma vez). | Firestore alerts (chave do pedido no ID do documento, createdAt ou createdMonth) |
| `alertas_por_desfecho` | Alertas por desfecho (alertas) | Alertas (um por destinatário) dos pedidos do período, pelo outcomeType registrado ao encerrar; os não encerrados contam em "em_aberto". | Firestore alerts/{id}.status e outcomeType |
| `tempo_ate_atendimento` | Tempo até "Estou atendendo" (mediana) (min) | Mediana de acknowledgedAt − createdAt dos alertas do período que foram marcados como em atendimento. | Firestore alerts/{id}.createdAt e acknowledgedAt (gravado desde a issue #116) |
| `tempo_ate_encerrar` | Tempo até encerrar o alerta (mediana) (min) | Mediana de closedAt − createdAt dos alertas encerrados do período (minutesToClose nos anonimizados). | Firestore alerts/{id}.createdAt, closedAt e minutesToClose |
| `nota_media_pontos` | Nota média dos pontos (de 5) | Média das notas (1 a 5) das avaliações feitas no período. | Firestore points/{id}/reviews (rating, createdAt) |
| `aberturas_mapa` | Aberturas do mapa no app (aberturas) | Soma dos contadores diários anônimos de abertura do mapa nos dias do período. | Firestore usageDaily/{dia}_{território}.mapOpens (POST /api/usage, sem identificação) |
| `rotas_iniciadas` | Rotas a pé iniciadas no app (rotas) | Soma dos contadores diários anônimos de modo GPS iniciado nos dias do período. | Firestore usageDaily/{dia}_{território}.routesStarted (POST /api/usage, sem identificação) |
| `respostas_usabilidade` | Respostas do questionário de usabilidade (respostas) | Questionários enviados no período, por perfil. | Firestore usabilitySurveys (sem uid) |
| `nota_sus` | Nota SUS média (de 100) | Média da nota SUS: ((soma de (resposta − 1) nos itens ímpares + soma de (5 − resposta) nos pares) × 2,5). Referência: 68. | Firestore usabilitySurveys.answers |

## Limites conhecidos

- **Alertas** guardam dados pessoais por 12 meses e depois são anonimizados (só mês, desfecho e tempo até encerrar); por isso, nos alertas antigos, o período é por mês e não há célula nem tempo até atendimento.
- **Tempo até "Estou atendendo"** só existe para alertas marcados depois desta versão (o campo `acknowledgedAt` é novo).
- **Aberturas do mapa e rotas iniciadas** são contadores diários anônimos (`POST /api/usage`): sem login, sem uid, sem localização e sem identificador do aparelho. Contam o app; o site não envia.
- **Nota SUS**: 68 é a média de referência da literatura. O questionário só aparece nos APKs de teste (`FASE_DE_TESTES` diferente de `0`), depois de o mapa abrir 3 vezes, e uma vez por aparelho.
- A leitura é feita por inteiro a cada consulta; serve ao volume do MVP (dezenas de pontos, centenas de testadores).
