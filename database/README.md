# Arquitetura de dados — Ponto Helô (PostgreSQL)

Alvo de escala e analytics do app. Hoje o app usa Cloud Firestore (ver wiki "Banco de Dados" e `mobile/firebase/firestore.rules`). Este documento descreve o banco PostgreSQL que substitui o Firestore como fonte transacional e o caminho até o data warehouse.

Arquivos:

| Caminho | Conteúdo |
|---|---|
| `esquema/aplicar.sql` | Ponto de entrada. Inclui os arquivos abaixo na ordem certa. |
| `esquema/base/` | Extensões, schemas, papéis, tipos, funções utilitárias, gatilho genérico de `updated_at` e permissões de schema. |
| `esquema/entidades/<entidade>/` | Uma pasta por entidade, com um arquivo por fase: `tabelas`, `indices`, `funcoes`, `gatilhos`, `particoes`, `rls`, `permissoes`, `dados`. |
| `consultas.sql` | Consultas de referência comentadas (pontos abertos mais próximos, sessão, leitura auditada, busca semântica, SLA, partições frias, LGPD). |

Entidades: `criptografia`, `backoffice` (admins e RBAC), `contas` (conta, PII, perfil, consentimento), `contatos`, `aparelhos`, `sessoes`, `pontos` (registro único da empresa e do ponto de acolhimento, tipos, equipe), `horarios` (turnos, exceções, feriados, "aberto agora"), `formacao` (protocolo de formação dos pontos, selo e trilha de auditoria), `servicos_publicos`, `ocorrencias` (pedidos de ajuda, destinatárias, trajeto, push, anexos, embeddings), `avaliacoes`, `auditoria`, `particoes` (política e manutenção) e `etl` (staging).

A ordem de `aplicar.sql` é por fase, não por entidade: primeiro todas as tabelas, depois índices, funções, gatilhos, partições, RLS, permissões e dados. Assim uma entidade pode referenciar outra sem depender da ordem das pastas.

Requisitos: PostgreSQL 18+ (usa `uuidv7()` nativo), PostGIS 3.4+, pgvector 0.8+, pgcrypto. Em PostgreSQL 17, troque `uuidv7()` por `gen_random_uuid()`. O esquema é para banco novo (não é idempotente).

```bash
cd database/esquema
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f aplicar.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f ../testes/formacao.sql   # roda numa transação e desfaz
```

### Formação dos pontos de acolhimento

> Este modelo ainda prevê **um** protocolo e prazo em dias. No Firestore, que é o banco em uso, já há vários protocolos, histórico por protocolo e versão e prazo fixo de 48 h (ver `backend/README.md`, "Formação"). Antes de migrar, inclua `protocol_id` em `app.training_protocol_versions` e nas conclusões e troque `grace_days` por 48 h.

Um ponto liberado pelo backoffice só entra no mapa (`app.v_points_on_map`) depois de concluir a versão vigente do protocolo de formação. A correção é feita no banco por `app.submit_training()`, então o gabarito nunca sai do PostgreSQL. Quando uma versão nova é publicada, cada ponto que já tinha concluído alguma ganha o prazo da versão (`grace_days`, 30 dias por padrão): enquanto o prazo corre o selo fica como "atualização pendente" e o ponto continua no mapa; depois disso ele sai até se atualizar. O estado é calculado na leitura por `app.point_training_status()`, sem job agendado.

Tudo fica em `app.training_events`, que só aceita INSERT. Os gatilhos registram sozinhos o cadastro do ponto, cada conclusão (com nota e hash do conteúdo) e cada versão publicada (com o prazo de cada ponto). A API registra início, módulos concluídos, reprovações e notificações. Em `metadata` vão só nota, módulo, prazo, hash do conteúdo e versão do app; nada de IP ou dado pessoal.

```sql
-- Linha do tempo de um ponto
SELECT occurred_at, event_type, version, metadata
FROM app.training_events WHERE point_id = $1 ORDER BY occurred_at;
```

### Onde está rodando

Neon (plano gratuito, região São Paulo `gru1`), recurso `ponto-helo-db` ligado ao projeto `ponto-helo-api` na Vercel. A conexão chega à API pelas variáveis `DATABASE_URL` e `DATABASE_URL_UNPOOLED`, criadas pela integração. Aplicado em 08/12/2026: 47 tabelas, 43 políticas de RLS e 32 funções. O app ainda lê e grava no Firestore; a migração da API para este banco é uma etapa separada.

---

## 1. Diagrama ER (textual)

Notação: `1 ── N` um para muitos; `1 ── 1` um para um; `N ── N` via tabela de junção; `(P)` tabela particionada por mês; `0..1` opcional.

```
                                  ┌──────────────────────┐
                                  │ sec.data_keys        │  DEK embrulhada pela KEK do KMS
                                  └──────────▲───────────┘
                     dek_id (N ── 1) de toda coluna *_enc │
                                             │
┌──────────────────┐ 1 ── 1 ┌───────────────┴──┐ 1 ── 0..1 ┌─────────────────────┐
│ sec.accounts     ├────────┤ sec.account_pii  │           │ sec.legacy_credent. │ (migração)
│ (usuaria|parceira)│        └──────────────────┘ ──────────┤                     │
└─┬───┬───┬───┬────┘                                       └─────────────────────┘
  │   │   │   │ 1 ── 0..1  app.user_profiles ── 1 ── 1 ── app.privacy_preferences
  │   │   │   │ 1 ── N     app.user_consents  N ── 1  app.consent_terms (finalidade+versão)
  │   │   │   │ 1 ── N     app.devices (push token)
  │   │   │   │ 1 ── N     sec.user_sessions (P) 1 ── N sec.refresh_tokens (P, mesma partição)
  │   │   │   │ 1 ── N     app.contact_invites
  │   │   │   └ 1 ── N     app.trusted_contacts N ── 0..1 sec.accounts (contato com app)
  │   │   │                                      ou telefone cifrado (contato sem app)
  │   │   │ 1 ── N  app.support_points (registro único: empresa e ponto de acolhimento)
  │   │   │              ├── N ── N app.support_types (app.support_point_types)
  │   │   │              │ 1 ── N app.support_point_hours
  │   │   │              │ 1 ── N app.support_point_hour_exceptions
  │   │   │              │ 1 ── N app.support_point_staff N ── 1 sec.accounts (parceira)
  │   │   │              │ 1 ── N app.point_reviews     N ── 1 sec.accounts (usuaria)
  │   │   │              │ 0..1 ── N app.occurrences.point_id
  │   │   │ 1 ── N  app.occurrences (P)      (autora; NULL só depois de anonimizada)
  │   │   │              │ 1 ── N app.occurrence_recipients (P)  N ── 0..1 support_points | accounts
  │   │   │              │                     │ 1 ── N app.push_deliveries (P) N ── 0..1 app.devices
  │   │   │              │ 1 ── N app.occurrence_status_history (P)
  │   │   │              │ 1 ── N app.occurrence_locations (P)   (trajeto em lotes)
  │   │   │              │ 1 ── N app.occurrence_attachments
  │   │   │              │ 1 ── N app.occurrence_embeddings      (um por modelo)
  │   │   │              │ 1 ── N app.occurrence_idempotency
  │   │   └ 1 ── 0..1 app.last_known_locations
  │
sec.admin_users N ── N sec.roles (sec.admin_user_roles)
sec.roles       N ── N sec.permissions (sec.role_permissions)
sec.admin_users 1 ── N sec.user_sessions (admin_user_id)
sec.admin_users 1 ── N app.support_points.verified_by | app.support_points.approved_by | app.point_reviews.moderated_by

audit.audit_logs (P)  sem FK de propósito (sobrevive à exclusão do ator)  + audit.chain_head (1 linha)
app.holidays, app.official_service_units (rede pública, via ETL)
staging.raw_official_units 1 ── N staging.official_units_clean ; staging.receita_cnpj
app.partition_policies (regras de retenção por tabela particionada)
```

Cardinalidades que importam:

- Cada linha de `app.support_points` reúne os dados da empresa e de seu ponto de acolhimento; o CNPJ não tem uma entidade separada. Ponto N ── N tipos de acolhimento.
- Ocorrência 1 ── N destinatários. Cada destinatário é um ponto **ou** um contato (CHECK). Um pedido não duplica destinatário (UNIQUE NULLS NOT DISTINCT).
- Avaliação: no máximo 1 por usuária e ponto (UNIQUE).
- Tipo da conta é amarrado por FK composta `(id, account_type)`: perfil de usuária só aponta para conta `usuaria`; equipe e dona de empresa só para `parceira`. Como a FK existe, o tipo da conta não pode mudar depois (era regra do Firestore).

---

## 2. Normalização (3FN) e exceções conscientes

- **Identidade separada de dado pessoal.** `sec.accounts` guarda só login (blind index), hash de senha e status. Nome, CPF, telefone e e-mail cifrados ficam em `sec.account_pii` (1:1). Motivo: a tabela mais lida não carrega PII, e apagar a pessoa é apagar uma linha.
- **Desfecho do atendimento pertence ao destinatário, não à ocorrência.** No Firestore cada destinatário era um documento de alerta com o desfecho junto. Aqui, `occurrences` guarda o fato (quem, onde, quando, tipo) e `occurrence_recipients` guarda quem foi avisado e o que fez. Nada se repete por destinatário.
- **Push token mora no aparelho.** `app.devices` tem o token; a sessão aponta para o aparelho. Token não se repete em cada sessão e é invalidado num lugar só.
- **Horários em linhas.** O texto livre `hours` do Firestore vira `support_point_hours` (um turno por linha) e `support_point_hour_exceptions` (por data). Feriados ficam em tabela própria, com escopo nacional/estadual/municipal.
- **Consentimento versionado e append-only.** `consent_terms` (finalidade + versão + hash do texto) e `user_consents` (cada decisão é uma linha). O estado atual é derivado (`v_current_consents`), não armazenado.
- **`push_deliveries` aponta só para o destinatário.** A ocorrência é deduzida pela FK; guardar `occurrence_id` ali seria dependência transitiva.
- **Exceções (desnormalizações deliberadas):**
  - `occurrence_created_at` nas tabelas filhas: exigência do particionamento (a FK precisa da chave de partição). É cópia controlada por FK, não pode divergir.
  - `occurrences.status`/`closed_at` derivam dos destinatários. Ficam materializados por trigger porque a fila "ocorrências abertas" é consultada o tempo todo.
  - `point_reviews.embedding` fica na própria avaliação (tabela pequena). O embedding do relato fica em tabela separada porque `occurrences` é quente e o vetor tem ~3 KB.

---

## 3. Segurança

### 3.1 Senhas: Argon2id

- O hash é calculado **na API**, nunca no banco (o banco não deve ver a senha, nem em log de statement).
- Parâmetros iniciais: `m=65536` (64 MiB), `t=3`, `p=1`, calibrados para ~250 ms no servidor. Mínimo aceitável pela OWASP: 19 MiB, t=2.
- O banco guarda só a string PHC: `$argon2id$v=19$m=65536,t=3,p=1$<salt>$<hash>`. O domínio `sec.argon2id_phc` rejeita qualquer outra coisa.
- **Não há coluna `password_salt`.** O salt (aleatório, 16 bytes) e os parâmetros já estão dentro da PHC. Uma coluna separada seria redundante e abriria espaço para divergir.
- Rehash no login quando os parâmetros da PHC estiverem abaixo do atual.
- Pepper opcional: HMAC da senha com chave do KMS antes do Argon2id. Protege contra vazamento só do banco.
- **Exceção (migração):** o Firebase Auth exporta scrypt modificado com hash e salt em campos separados. Esses ficam em `sec.legacy_credentials` (com `scrypt_salt`) só até o primeiro login, quando a API verifica com o algoritmo do Firebase e grava Argon2id.

### 3.2 Criptografia de coluna: envelope encryption

```
KMS (KEK, nunca sai)  ──embrulha──▶  DEK por conta / por empresa  ──cifra──▶  colunas *_enc e anexos
                                     guardada em sec.data_keys.wrapped_dek
                                     (kek_id + kek_version)
```

- **DEK por titular** (conta da usuária; empresa para dado de parceiro). Cada linha cifrada aponta para sua DEK (`dek_id`).
- O banco guarda a DEK **embrulhada** e o identificador/versão da KEK. A KEK fica no KMS (Cloud KMS/AWS KMS). Nenhuma chave mestra no banco.
- Rotação da KEK: re-embrulhar as DEKs (barato; dados não mudam). Rotação de DEK: nova linha em `data_keys`, recifragem preguiçosa.
- **Crypto-shredding:** `app.erase_account` apaga `wrapped_dek`. Tudo o que foi cifrado com ela fica ilegível, **inclusive em backups e PITR**. Isso resolve o conflito entre "apagar a pedido" (LGPD art. 18) e backups imutáveis.
- Formato: OpenPGP simétrico AES-256 (`pgp-sym-aes256`, com verificação de integridade MDC, sem compressão). Escolhido porque a API (bibliotecas OpenPGP) e o pgcrypto leem o mesmo formato, o que permite a função auditada (`entidades/ocorrencias/funcoes.sql`) decifrar dentro do banco. Se nunca for preciso decifrar no banco, AES-256-GCM na API é preferível (`algorithm = 'aes-256-gcm'`).
- AAD/contexto: a API inclui tabela, coluna e id da linha na mensagem cifrada para impedir que um texto cifrado seja copiado para outra linha.

### 3.3 Blind index (HMAC)

- Para buscar por igualdade sem decifrar: `cpf_bidx = HMAC-SHA256(chave_bidx, cpf_normalizado)`. Mesmo esquema para telefone (E.164) e e-mail (minúsculo, sem espaços).
- A chave do HMAC fica no KMS/secret manager, **separada** das DEKs, com versão (`bidx_key_version`).
- Por que HMAC e não SHA-256: CPF tem cerca de 10⁹ valores possíveis. SHA-256 puro (o que o Firebase usa hoje no e-mail sintético `<sha256(cpf)>@cpf...`) é quebrado por força bruta em minutos. Sem a chave, o HMAC não é.
- Índice B-Tree `UNIQUE` (precisa de unicidade para login). Só serve para igualdade: não há busca por prefixo, de propósito.
- `cpf_enc` é opcional. O login só precisa do blind index; guardar o CPF cifrado só se houver obrigação legal.

### 3.4 Sessões e refresh tokens

- Access token opaco (256 bits aleatórios, TTL 15 min) e refresh token (TTL 30 dias, rotação a cada uso). O banco guarda **só o SHA-256** (`token_hash`). SHA-256 basta aqui: o token é aleatório, não há o que adivinhar.
- Rotação com `family_id`, `parent_id` e `replaced_by`. Se um refresh já usado reaparece, a família inteira e a sessão são revogadas (`sec.rotate_refresh_token`). A função não lança erro nesse caso, para a API conseguir fazer COMMIT da revogação.
- `user_sessions` guarda `ip_address inet`, `user_agent`, `device_id`. Isso é registro de acesso a aplicação: o Marco Civil (art. 15) exige guardar por 6 meses. A política de partição mantém 7 meses quentes e depois arquiva.

### 3.5 Outras regras

- Anexos: a API remove EXIF/GPS antes do upload; `exif_stripped` tem CHECK que só aceita `true`. O arquivo vai cifrado para o object storage; o banco guarda chave do objeto, SHA-256 (cadeia de custódia), MIME e tamanho.
- Avaliações não são públicas. O ponto vê só agregados com pelo menos 5 avaliações aprovadas (`v_point_review_summary`, k-anonimato). Isso é mais restrito que o Firestore, onde o ponto lia cada avaliação: num ponto pequeno, uma avaliação individual identifica quem procurou acolhimento.
- Não guardamos identidade de gênero. O app atende mulheres cis e trans sem exigir esse dado sensível.
- O protocolo da ocorrência (`public_id`) é aleatório (96 bits): não revela volume nem data.

### 3.6 Modo disfarce fica só no aparelho

O código da calculadora **não** vai para o servidor, nem como hash:

- é curto (4–6 dígitos): qualquer hash é revertido por força bruta em segundos;
- um vazamento ou uma requisição judicial revelaria que a usuária esconde o app de alguém, o que já é um risco;
- o disfarce precisa funcionar sem rede.

O servidor só conhece o efeito colateral que precisa: `privacy_preferences.discreet_notifications` (push com texto neutro). Nem a flag "usa disfarce" é guardada.

---

## 4. Indexação

| Tipo | Onde | Por quê |
|---|---|---|
| B-Tree | PKs, FKs, `UNIQUE` (blind index, CNPJ, push token), `(account_id, created_at DESC)` | Padrão. Igualdade, intervalo, ordenação. Único tipo que suporta `UNIQUE`. |
| B-Tree parcial | `occurrences (status, created_at) WHERE status IN ('aberta','reconhecida','em_atendimento')`; fila de moderação; destinatários ativos | A imensa maioria das linhas está encerrada. O índice fica do tamanho da fila. |
| HASH | `user_sessions.token_hash`, `refresh_tokens.token_hash`, `contact_invites.code_hash`, `occurrences.public_id` | Ver abaixo. |
| GiST | `support_points.location WHERE status = 'liberado'`, `occurrences.location`, unidades oficiais | `ST_DWithin` e KNN (`<->`) em `GEOGRAPHY(Point,4326)`. O parcial casa com o filtro do app. |
| HNSW | `occurrence_embeddings.embedding`, `point_reviews.embedding` (`vector_cosine_ops`, `m=16`, `ef_construction=64`) | Busca aproximada por cosseno. `hnsw.ef_search` na consulta controla recall × latência. |
| BRIN | `audit_logs.occurred_at`, `occurrence_locations.recorded_at`, `push_deliveries.created_at`, `status_history.changed_at` | Tabelas append-only em ordem de tempo. Índice de poucos KB. |

**Quando HASH vale mais que B-Tree:**

- Só igualdade (`=`), nunca intervalo nem ordenação.
- Chave larga e aleatória (32 bytes de hash, 26 caracteres de protocolo): o índice HASH guarda 4 bytes por entrada, fica menor e mais raso que o B-Tree.
- Não precisa de `UNIQUE` (HASH não suporta). Para hash de token de 256 bits, colisão é desprezível. Para `public_id` em tabela particionada, `UNIQUE` global é impossível de qualquer forma (índice único exige a chave de partição).
- Desde o PostgreSQL 10 é WAL-logado e seguro em réplica.
- Onde há `UNIQUE` (ex.: `support_points.public_id`), o B-Tree já existe e um HASH extra seria só custo de escrita.

**Redis como cache:**

- Sessão: `hash do token → (account_id, expira)` com TTL ≤ 60 s. Revogação apaga a chave. O banco continua sendo a verdade.
- "Aberto agora": por ponto, guardar `aberto` com TTL até a próxima mudança (próxima abertura/fechamento calculada a partir dos horários). Invalidar quando a equipe edita horário ou exceção.
- Lista de pontos próximos: cache por célula H3 (resolução 8) + minuto. Nunca cachear com a coordenada exata da usuária na chave.

---

## 5. "Aberto agora"

Implementado em `app.point_effective_hours`, `app.is_point_open` e, por extenso, na consulta 1 de `consultas.sql`.

1. Converter o instante para hora local com o fuso IANA do ponto: `now() AT TIME ZONE 'America/Maceio'`. Nunca somar `-03:00` na mão: o fuso é regra política e pode mudar (o Brasil já teve horário de verão).
2. Separar data local, hora local e dia da semana (`EXTRACT(DOW)`, 0 = domingo).
3. Horário efetivo de uma data, por prioridade:
   1. exceção da data (`support_point_hour_exceptions`): `is_closed`, `is_24h` ou turno especial;
   2. feriado (nacional, estadual 27 = AL, municipal 2704302 = Maceió) se o ponto tem `closed_on_holidays`;
   3. horário regular do dia da semana.
4. Aberto se, no horário efetivo de **hoje**:
   - `is_24h`; ou
   - turno normal (`opens_at < closes_at`) e `opens_at ≤ hora < closes_at`; ou
   - turno que passa da meia-noite (`opens_at > closes_at`) e `hora ≥ opens_at`.
5. Ou se, no horário efetivo de **ontem**, havia turno que passa da meia-noite e `hora < closes_at`. Exemplo: segunda 22:00–06:00 vale na terça às 02:00. A exceção/feriado de ontem é respeitada, porque o turno pertence ao dia em que começou.
6. `opens_at = closes_at` é proibido por CHECK. Para 24 horas use `is_24h`. `closes_at = '00:00'` significa fechar à meia-noite.

---

## 6. Particionamento, hot/cold e retenção

Tabelas `PARTITION BY RANGE` mensal (limites em UTC):

| Tabela | Chave | Quente | Ao expirar |
|---|---|---|---|
| `app.occurrences` | `created_at` | 13 meses | archive |
| `app.occurrence_recipients`, `app.occurrence_status_history` | `occurrence_created_at` | 13 meses | archive |
| `app.occurrence_locations` (trajeto) | `occurrence_created_at` | 2 meses | **drop** |
| `app.push_deliveries` | `occurrence_created_at` | 3 meses | drop |
| `sec.user_sessions` | `created_at` | 7 meses | archive (Marco Civil: 6 meses) |
| `sec.refresh_tokens` | `session_created_at` | 7 meses | drop |
| `audit.audit_logs` | `occurred_at` | 12 meses | archive (frio por 5 anos; definir com jurídico) |

Decisões:

- **Co-particionamento.** As filhas de `occurrences` são particionadas pela data da ocorrência mãe, não pela própria data. Assim um mês inteiro da família sai junto e a FK composta continua válida.
- **Criação de partições:** `app.ensure_future_partitions(3)` diariamente (pg_cron). Cria até 3 meses à frente.
- **Partição DEFAULT** em cada tabela: rede de segurança para um pedido de ajuda nunca falhar por falta de partição. Deve ficar vazia; a consulta 6.1 serve de alarme.
- **Hot → cold** (`app.detach_expired_partitions`, mensal, papel dono):
  1. desanexa na ordem segura (filhas antes das mães, por `archive_order`);
  2. `drop`: apaga na hora (trajeto, push, refresh tokens);
  3. `archive`: remove as FKs da tabela desanexada, move para o schema `archive` e, se informado, para um tablespace barato (`SET TABLESPACE`);
  4. exportar para **Parquet** (zstd) no object storage, particionado por `ano=/mes=` (extensão pg_parquet ou DuckDB lendo o Postgres);
  5. conferir contagem e checksum, registrar no audit, `DROP TABLE`.
  - Em produção, `DETACH PARTITION ... CONCURRENTLY` evita bloquear escrita (fora de transação).
- **Retenção LGPD:**
  - **12 meses após o encerramento**, `app.anonymize_closed_occurrences` tira o vínculo com a pessoa (`account_id = NULL`), apaga relato, anexos (fila para o storage), embeddings, trajeto, contatos destinatários e atores do histórico, e arredonda a localização para grade de ~1,1 km. Fica o fato estatístico.
  - Por isso o archive da família de ocorrências é aos 13 meses: o que vai para o frio já está anonimizado. O DETACH da mãe falha se ainda houver anexo/embedding apontando para ela (proteção natural).
  - Trajeto: sai em até 2 meses pelo `drop` de partição; antes disso, se a usuária pediu retenção menor (`trajectory_retention_days`), a consulta 7.2 apaga.
  - Exclusão a pedido: `app.erase_account` (anonimiza na hora + crypto-shredding).

---

## 7. ETL das bases oficiais e ELT para o DW

### 7.1 ETL (bases oficiais → transacional)

Fontes: delegacias especializadas (DEAM) e CRAM (Secretaria de Segurança de AL, Ministério das Mulheres, dados abertos), Casa da Mulher Brasileira, Defensoria, hospitais de referência; **Dados Abertos do CNPJ** da Receita (verificação de parceiros); calendário de feriados.

1. **Extração:** download agendado; guardar o arquivo bruto com SHA-256 (`staging.raw_official_units.source_file_sha256`) e o registro em `jsonb`. Reprocessável.
2. **Higienização:** trim, maiúsculas/minúsculas, `unaccent`, abreviações de logradouro (R., Av.), telefone para E.164, CEP 8 dígitos, código IBGE do município. CNPJ: só AL, só colunas da empresa; **sem quadro de sócios**; razão social de MEI tem o CPF do titular removido.
3. **Geocodificação:** Nominatim próprio (ou provedor pago) com cache; grava `geocode_precision` e `geocode_score`. Abaixo do limiar ou fora do polígono do município → `needs_review = true` (fila manual).
4. **Deduplicação:** mesma unidade em fontes diferentes = similaridade de nome (pg_trgm ≥ 0,6) **e** distância ≤ 150 m (`ST_DWithin`) **ou** mesmo telefone. Agrupa em `dedup_cluster_id`; fonte mais confiável vence campo a campo.
5. **Anonimização:** essas bases são institucionais; qualquer nome de pessoa (servidor, sócio) é descartado na higienização.
6. **Carga:** `staging.official_units_clean` → `app.official_service_units` com `INSERT ... ON CONFLICT (source, source_record_id) DO UPDATE`. Unidades que sumiram da fonte viram `active = false` (não apaga). CNPJ: `staging.receita_cnpj` preenche `support_points.receita_situacao`; situação diferente de ATIVA bloqueia a verificação.

### 7.2 ELT para o DW

- **Destino:** BigQuery, ClickHouse ou DuckDB sobre o mesmo Parquet do cold storage.
- **Extração:** papel `ph_dw_export`, que só tem `GRANT SELECT` em colunas não identificáveis (sem `account_id`, sem `*_enc`, sem IP). Diário, incremental por `status_changed_at`.
- **Regra fixa: nenhum dado identificável no DW.** Sem ids de conta, sem coordenada exata, sem texto livre. Ids de ocorrência viram HMAC com chave própria do DW (não reversível para o transacional).
- **Modelos dbt:**
  - `stg_occurrences`, `stg_recipients`, `stg_points`: tipagem e renome.
  - `fct_response_sla`: por ponto e semana, p50/p90 até confirmar, % dentro da meta, % sem resposta, desfechos.
  - `mart_heatmap_h3`: localização convertida para célula **H3** (resolução 8, ~0,7 km²) no export; agregação semanal por categoria; **k-anonimato**: célula com menos de 10 ocorrências é suprimida ou sobe para a resolução 7. Nunca publicar mapa por dia.
  - `mart_engagement`: contagens diárias agregadas (alertas, usuárias ativas como contagem, pontos ativos), sem ids.

Exemplo do modelo de mapa de calor (dbt, dialeto DuckDB/ClickHouse):

```sql
-- models/marts/mart_heatmap_h3.sql
with base as (
  select h3_cell_r8, category, date_trunc('week', created_at) as semana
  from {{ ref('stg_occurrences') }}       -- já chega com h3_cell_r8, sem lat/lng
),
agg as (
  select h3_cell_r8, category, semana, count(*) as n
  from base group by all
)
select * from agg where n >= {{ var('k_min', 10) }}   -- supressão de células pequenas
```

---

## 8. RBAC, auditoria e RLS

**RBAC do backoffice:** `admin_users N ── N roles N ── N permissions`. Papéis iniciais: `admin_plataforma`, `analista_parcerias`, `moderadora`, `dpo`, `auditora`. Permissões granulares (`points.approve`, `occurrences.read_sensitive`, `audit.read`, `lgpd.execute`...). Concessão tem `granted_by` (ninguém se autoconcede, CHECK) e `expires_at` para acesso temporário. MFA obrigatório (`mfa_secret_enc NOT NULL`).

**Papéis de banco:** `ph_api` (app), `ph_backoffice`, `ph_etl`, `ph_dw_export`. Todos `NOBYPASSRLS`; nenhum é dono de tabela.

**audit_logs imutável:**

- Trigger `BEFORE UPDATE OR DELETE` (clonado em cada partição) e `BEFORE TRUNCATE` na mãe **e em cada partição** — TRUNCATE direto numa partição não dispara o trigger da mãe; `create_monthly_partition` recria o bloqueio. `REVOKE UPDATE, DELETE, TRUNCATE` de todos os papéis.
- Sem FK para o ator: o log sobrevive à exclusão da conta. `details` nunca leva PII nem texto decifrado.
- **Encadeamento por hash (opcional):** `ALTER DATABASE ... SET audit.hash_chain = 'on'`. Cada linha guarda `prev_hash` e `row_hash = sha256(prev_hash || forma canônica)`. A consulta 8 recalcula e acusa adulteração. Custo: serializa escritores de auditoria até o COMMIT; gravar o log no fim da transação. Para garantia externa, publicar o último hash do dia fora do banco (ex.: bucket com retenção WORM).
- Retenção só por `DETACH` de partição pelo dono (DDL), que deve ser registrado por pgaudit.

**Leitura de dado sensível:** `sec.read_occurrence_report` (SECURITY DEFINER) checa a permissão, exige justificativa, grava `audit_logs` e `RAISE LOG`, e só então decifra com a DEK recebida da API (a KEK nunca passa pelo banco). Se quem chama fizer ROLLBACK, o log transacional some; por isso a API chama em autocommit e o `RAISE LOG` deixa a segunda trilha. Configurar `log_parameter_max_length = 0` para o papel, para a DEK não ir ao log.

**RLS:** a API faz `SET LOCAL app.account_id = '<uuid>'` em cada transação (compatível com pgBouncer em modo transaction).

- Usuária: vê e altera só o que é seu (perfil, PII, aparelhos, consentimentos, ocorrências, avaliações).
- Destinatário: equipe do ponto e contato veem a ocorrência e o trajeto em que foram avisados; atualizam só a própria linha de destinatário; depois de encerrada, a linha não muda (trigger).
- Ponto: público só quando `liberado`; equipe edita enquanto `pendente`.
- Backoffice: metadados de ocorrência por privilégio de coluna (sem `report_enc`).
- Funções de apoio (`is_staff_of_point`, `owns_occurrence`, `is_recipient_of`) são SECURITY DEFINER para evitar recursão entre políticas.
- Partições não recebem GRANT: não dá para contornar a RLS consultando a partição direto. Não usar `ALTER DEFAULT PRIVILEGES` nos schemas particionados.
- Views com dado pessoal usam `security_invoker = true` para respeitar a RLS de quem consulta.

---

## 9. Alta disponibilidade

- Primário + 2 réplicas em zonas diferentes (São Paulo). Uma réplica síncrona (`synchronous_standby_names = 'ANY 1 (...)'`): pedido de ajuda confirmado não se perde num failover. Failover automático com Patroni ou serviço gerenciado (Cloud SQL/RDS/AlloyDB).
- Leitura pesada (pontos próximos, painéis) nas réplicas; escrita de alerta sempre no primário.
- PITR: backup base diário + WAL contínuo (pgBackRest ou WAL-G) em object storage cifrado; retenção de 14–35 dias; restauração testada todo mês. O crypto-shredding garante que dado apagado a pedido não "volta" de backup.
- pgBouncer em modo transaction na frente (contexto da RLS por `SET LOCAL`; prepared statements com pgBouncer 1.21+).

---

## 10. Do Firestore para o PostgreSQL

### 10.1 Mapeamento

| Firestore | PostgreSQL |
|---|---|
| `users/{uid}` (`name`, `role`) | `sec.accounts` (tipo) + `sec.account_pii` (nome cifrado) + `app.user_profiles` |
| `users/{uid}.consentVersion/consentAt` | `app.user_consents` → `app.consent_terms` (versão `2026-12`) |
| Firebase Auth (`<sha256(cpf)>@cpf...` + scrypt) | `sec.legacy_credentials` → `sec.accounts.cpf_bidx` + Argon2id no primeiro login |
| `users/{uid}/contacts/{contactUid}` | `app.trusted_contacts` |
| `invites/{code}` | `app.contact_invites` (só hash do código) |
| `users/{uid}/devices/{deviceId}` | `app.devices` |
| `users/{uid}/private/location` | `app.last_known_locations` |
| `points/{uid}` | `app.support_points` (endereço estruturado, `location`, `status`) |
| `points/{uid}.hours` (texto) | `app.support_point_hours` + exceções (parse + revisão manual) |
| `points/{uid}/reviews/{authorUid}` | `app.point_reviews` |
| `companies/{uid}.cnpj` | `app.support_points.cnpj` (junto dos dados do ponto de acolhimento) |
| `admins/{uid}` | `sec.admin_users` + `sec.admin_user_roles` |
| `alerts/{key}_{dest}` | `app.occurrences` (um por `key`) + `app.occurrence_recipients` (um por destinatário) + `app.occurrence_idempotency` |
| `alerts.status` open/acknowledged/closed | `recipients.status` pendente/reconhecida/encerrada; ocorrência derivada |
| `alerts.outcomeType/outcome/closedAt` | `recipients.outcome_type` / `outcome_note_enc` / `closed_at` |
| `alerts/{id}/locations/{id}` | `app.occurrence_locations` (em lotes, `batch_id`) |
| `notifications/{id}` | `app.push_deliveries` |
| Regras de segurança | RLS + privilégios de coluna + triggers (`recipient_guard`, `review_guard`) |

### 10.2 Migração

1. **Banco em sombra.** Subir o schema. Nenhuma leitura do app ainda.
2. **Carga inicial.** Exportar com Admin SDK (ou `gcloud firestore export`) para `staging`, transformar e carregar. Firebase UID vira `legacy_credentials.firebase_uid`. Alertas são agrupados pelo prefixo `{key}` do ID. Horário em texto passa por parser; o que não parsear vai para revisão da dona do ponto.
3. **Escrita dupla.** Hoje parte das escritas sai direto do app para o Firestore (perfil, convites, contatos, pontos, avaliações, criação de alerta). Mover essas escritas para a API. Enquanto isso, triggers do Firestore (Cloud Functions `onWrite`) publicam numa fila e um consumidor faz upsert idempotente no PostgreSQL.
4. **Conferência.** Contagens e amostras por coleção, diariamente, até zerar a divergência.
5. **Virada de leitura.** API passa a ler do PostgreSQL; Firestore fica só como espelho.
6. **Credenciais.** No primeiro login pós-virada, a API verifica o scrypt legado, grava Argon2id, calcula `cpf_bidx` a partir do CPF digitado (o CPF não existe em lugar nenhum hoje) e apaga a linha legada. Após o prazo (ex.: 6 meses), quem não logou recebe reset forçado e `legacy_credentials` é removida.
7. **Desligamento.** Firestore em somente leitura, export final para cold storage cifrado, depois exclusão.
