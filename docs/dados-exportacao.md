# Exportação da base territorial: dicionário de dados

Issue #115. Só a equipe (`admins/{uid}`) exporta, e a API confere isso em cada pedido.

## Como baixar

- **No app:** Minha conta → *Indicadores e exportação* → escolha período (e território, se houver mais de um) → **CSV** ou **GeoJSON**. O app pede um link de 10 minutos e abre no navegador, que baixa o arquivo.
- **Direto na API:** `GET /api/admin/export?dataset=pontos|comercios|alertas&format=csv|geojson&territorio=<id>&de=AAAA-MM-DD&ate=AAAA-MM-DD` com `Authorization: Bearer <token do Firebase>`.

Datas do filtro são dias no fuso do território. O período vale para a data de cadastro (pontos), da visita (comércios) e do pedido (alertas).

## Formatos

- **CSV**: UTF-8 com BOM, vírgula como separador, ponto decimal, primeira linha com os nomes das colunas. Na planilha: abrir direto (LibreOffice, Google Planilhas) ou *Dados → De texto/CSV* no Excel. No QGIS: *Camada → Adicionar camada de texto delimitado*, X = `lng`, Y = `lat`, SRC EPSG:4326.
- **GeoJSON** (RFC 7946, WGS 84): pontos e comércios como `Point`; células de alerta como `Polygon` de 0,01°. Abre arrastando no QGIS.

Texto que começaria com `=`, `+`, `-` ou `@` sai com `'` na frente, para a planilha não executar como fórmula.

## O que **nunca** sai

Nome de ninguém, CPF, CNPJ, telefone, endereço, observações livres, relato do atendimento, uid ou ID de documento (o ID do ponto é o uid da dona), quem fez a visita ou quem decidiu, trajeto e coordenada exata de alerta. Há teste (`backend/test/modules/insights/insights.test.ts`) que planta esses dados no banco e confere que nenhum aparece em nenhum dos seis arquivos.

## `pontos`

| Coluna | Tipo | Descrição |
|---|---|---|
| `territorio` | texto | id do território (`territorios.json`); sem registro, o padrão |
| `situacao` | `pending` \| `liberado` \| `bloqueado` | Situação do credenciamento hoje |
| `atividade` | texto | Ramo informado pelo estabelecimento (ex.: Padaria) |
| `lat`, `lng` | número | Coordenadas do estabelecimento (5 casas, ~1 m) |
| `data_cadastro` | AAAA-MM-DD | Dia do cadastro |
| `data_credenciamento` | AAAA-MM-DD | Dia da decisão "liberado" mais recente (vazio se não está liberado) |
| `formacao` | `nao_iniciada` \| `em_dia` \| `atualizacao_pendente` \| `vencida` | Situação da formação hoje |
| `versao_formacao` | número | Versão do protocolo concluída |

## `comercios`

| Coluna | Tipo | Descrição |
|---|---|---|
| `territorio` | texto | id do território |
| `situacao` | `pending` \| `validated` \| `rejected` | Validação cruzada da visita |
| `tipo` | texto | Tipo de comércio (mercadinho, farmácia, …) |
| `bairro` | texto | Bairro informado na visita |
| `horario` | `comercial` \| `estendido` \| `24h` \| `nao_sei` | Horário de funcionamento |
| `tamanho_equipe` | `1` \| `2a5` \| `6mais` | Pessoas trabalhando |
| `mulheres_na_equipe` | `sim` \| `nao` \| `nao_sei` | Há mulheres na equipe |
| `adesao` | 1 a 5 | Receptividade percebida na visita |
| `lat`, `lng` | número | Coordenadas do comércio |
| `data_visita` | AAAA-MM-DD | Dia da visita |
| `cadastrou_ponto` | `sim` \| `nao` | O cadastro já tem conta de ponto |
| `credenciado` | `sim` \| `nao` | O ponto ligado está liberado |

## `alertas` (agregado)

| Coluna | Tipo | Descrição |
|---|---|---|
| `territorio` | texto | Território do ponto avisado; sem ponto, o território que cobre o local |
| `mes` | AAAA-MM | Mês do pedido |
| `celula_lat`, `celula_lng` | número | Centro da célula de 0,01° (~1,1 km). **Vazio** quando a célula teve menos de 3 pedidos no mês (somados numa linha só) ou o pedido já foi anonimizado |
| `pedidos` | número | Pedidos de ajuda distintos (o mesmo pedido para ponto e contatos conta 1) |
