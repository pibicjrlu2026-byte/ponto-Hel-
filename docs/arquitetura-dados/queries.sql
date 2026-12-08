-- =============================================================================
-- Ponto Helô — queries de referência (rodar depois de schema.sql)
-- =============================================================================
-- Cada consulta está como PREPARE (forma que a API usa, com $1, $2...) seguida de
-- um EXECUTE de exemplo. Num banco vazio os EXECUTE retornam zero linhas.
-- Chamadas que exigem dados reais (decifrar relato, apagar conta) ficam comentadas.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Os 5 pontos mais próximos ABERTOS AGORA
-- -----------------------------------------------------------------------------
-- Estratégia:
--  a) "candidatos": KNN no índice GiST parcial (status = 'liberado'). ST_DWithin
--     corta pelo raio; ORDER BY location <-> ponto usa o índice para trazer os mais
--     próximos primeiro. Pegamos 50 porque parte deles estará fechada.
--  b) "agora": converte o instante para a hora local de America/Maceio. Nunca
--     somar -03 na mão: o fuso é IANA e a regra pode mudar.
--  c) "dias": hoje (desloc 0) e ontem (desloc 1). Ontem entra porque um turno
--     22:00–06:00 de ontem ainda vale às 02:00 de hoje.
--  d) "horarios": exceção da data vence; senão horário regular, exceto feriado em
--     ponto que fecha em feriado.
--  e) "abertos": regras de 24h, turno normal e turno que passa da meia-noite.
-- $1 = latitude, $2 = longitude, $3 = instante de referência, $4 = raio em metros
PREPARE pontos_abertos_proximos(float8, float8, timestamptz, float8) AS
WITH params AS (
  SELECT ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography AS aqui,   -- (lng, lat)
         $3 AS em,
         $4 AS raio_m
),
candidatos AS (
  SELECT sp.id, sp.public_id, sp.name, sp.phone, sp.location, sp.ibge_city_code,
         sp.closed_on_holidays, sp.timezone,
         sp.location <-> p.aqui AS dist_knn
  FROM app.support_points sp, params p
  WHERE sp.status = 'liberado'                      -- casa com o predicado do índice parcial
    AND ST_DWithin(sp.location, p.aqui, p.raio_m)
  ORDER BY sp.location <-> p.aqui
  LIMIT 50
),
agora AS (
  SELECT c.id, (p.em AT TIME ZONE c.timezone) AS lts
  FROM candidatos c, params p
),
dias AS (
  SELECT a.id, (a.lts::date - k) AS dia, k AS desloc, a.lts::time AS hora
  FROM agora a CROSS JOIN (VALUES (0), (1)) AS v(k)
),
horarios AS (
  -- (1) exceção da data
  SELECT d.id, d.desloc, d.hora, e.opens_at, e.closes_at, e.is_24h, e.is_closed
  FROM dias d
  JOIN app.support_point_hour_exceptions e
    ON e.point_id = d.id AND e.exception_date = d.dia
  UNION ALL
  -- (2) horário regular, se não houver exceção e não for feriado em que fecha
  SELECT d.id, d.desloc, d.hora, h.opens_at, h.closes_at, h.is_24h, false
  FROM dias d
  JOIN candidatos c ON c.id = d.id
  JOIN app.support_point_hours h
    ON h.point_id = d.id AND h.day_of_week = extract(dow FROM d.dia)
  WHERE NOT EXISTS (SELECT 1 FROM app.support_point_hour_exceptions e
                    WHERE e.point_id = d.id AND e.exception_date = d.dia)
    AND NOT (c.closed_on_holidays AND EXISTS (
          SELECT 1 FROM app.holidays f
          WHERE f.holiday_date = d.dia
            AND (f.scope = 'nacional'
                 OR (f.scope = 'estadual'  AND f.ibge_code = c.ibge_city_code / 100000)
                 OR (f.scope = 'municipal' AND f.ibge_code = c.ibge_city_code))))
),
abertos AS (
  SELECT DISTINCT id
  FROM horarios
  WHERE NOT is_closed
    AND (
      (desloc = 0 AND (is_24h
                       OR (opens_at < closes_at AND hora >= opens_at AND hora < closes_at)
                       OR (opens_at > closes_at AND hora >= opens_at)))
      OR
      (desloc = 1 AND NOT is_24h AND opens_at > closes_at AND hora < closes_at)
    )
)
SELECT c.public_id, c.name, c.phone,
       round(ST_Distance(c.location, p.aqui)::numeric) AS distancia_m,
       ST_Y(c.location::geometry) AS lat, ST_X(c.location::geometry) AS lng
FROM candidatos c
JOIN abertos a ON a.id = c.id
CROSS JOIN params p
ORDER BY c.dist_knn
LIMIT 5;

-- Centro de Maceió, agora, raio de 10 km.
EXECUTE pontos_abertos_proximos(-9.6658, -35.7353, now(), 10000);

-- Versão curta com a função do schema (mesma regra; bom para cache em Redis):
--   SELECT ... FROM candidatos c WHERE app.is_point_open(c.id, now()) ORDER BY c.dist_knn LIMIT 5;

-- -----------------------------------------------------------------------------
-- 2. Validar sessão pelo hash do token; rotação e reuso de refresh token
-- -----------------------------------------------------------------------------
-- A API recebe o token opaco, calcula SHA-256 e busca só pelo hash (índice HASH).
-- O token nunca chega ao banco. Resultado positivo pode ir para o Redis por até
-- 60 s (chave = hash), invalidado na revogação.
-- $1 = sha256(access token)
PREPARE validar_sessao(bytea) AS
SELECT s.id AS session_id, s.created_at AS session_created_at, s.account_id, a.account_type,
       s.access_expires_at
FROM sec.user_sessions s
JOIN sec.accounts a ON a.id = s.account_id
WHERE s.token_hash = $1
  AND s.revoked_at IS NULL
  AND s.access_expires_at > now()
  AND s.expires_at > now()
  AND a.status = 'ativa';

EXECUTE validar_sessao(public.digest('token-de-exemplo', 'sha256'));

-- Otimização opcional: se o token levar o mês de criação no prefixo (ex.: "202612.<aleatório>"),
-- a API acrescenta  AND s.created_at >= $2 AND s.created_at < $3  e o planejador
-- poda partições, consultando um índice HASH em vez de um por mês.

-- Rotação: troca o refresh token. Reuso de token já usado revoga a família e a
-- sessão (provável roubo). A API deve fazer COMMIT mesmo quando o resultado é
-- 'reuse_detected'.
-- $1 = hash do refresh apresentado, $2 = hash do novo refresh, $3 = hash do novo access
PREPARE rotacionar_refresh(bytea, bytea, bytea) AS
SELECT * FROM sec.rotate_refresh_token($1, $2, $3);

EXECUTE rotacionar_refresh(public.digest('refresh-antigo', 'sha256'),
                           public.digest('refresh-novo', 'sha256'),
                           public.digest('access-novo', 'sha256'));

-- Revogação manual da família (ex.: "sair de todos os aparelhos" usa a sessão inteira).
-- $1 = family_id
PREPARE revogar_familia(uuid) AS
UPDATE sec.refresh_tokens
   SET revoked_at = now(), revoke_reason = 'manual'
 WHERE family_id = $1 AND revoked_at IS NULL;

EXECUTE revogar_familia('00000000-0000-0000-0000-000000000000');

-- -----------------------------------------------------------------------------
-- 3. Acesso administrativo a dado sensível, auditado na mesma transação
-- -----------------------------------------------------------------------------
-- Fluxo da API do backoffice:
--   1) confere MFA e papel; 2) desembrulha a DEK no KMS (kek_id/kek_version de
--   sec.data_keys); 3) em autocommit:
--        SET app.admin_id = '<uuid>'; SET app.request_id = '<uuid>';
--        EXECUTE ler_relato(...);
--   A função checa a permissão occurrences.read_sensitive, grava audit_logs e
--   RAISE LOG, e só então decifra. Sem permissão: erro e nada é lido.
PREPARE ler_relato(uuid, timestamptz, bytea, text) AS
SELECT sec.read_occurrence_report($1, $2, $3, $4) AS relato;

-- Exemplo (precisa de dados e da DEK correta):
-- EXECUTE ler_relato('<occurrence_id>', '<created_at>', '\x<dek>'::bytea,
--                    'Pedido judicial nº 0000000-00.2027.8.02.0001');

-- Quem leu o quê (para a DPO):
PREPARE leituras_sensiveis(timestamptz, timestamptz) AS
SELECT occurred_at, actor_id AS admin_id, entity_id AS occurrence_id, reason
FROM audit.audit_logs
WHERE action = 'occurrence.report_read'
  AND occurred_at >= $1 AND occurred_at < $2
ORDER BY occurred_at DESC;

EXECUTE leituras_sensiveis(now() - interval '30 days', now());

-- -----------------------------------------------------------------------------
-- 4. Busca semântica de relatos parecidos (HNSW)
-- -----------------------------------------------------------------------------
-- Uso: equipe de análise encontra padrões (mesmo agressor descrito em relatos
-- diferentes, local recorrente). Sempre por ph_backoffice e com audit.log, porque
-- o vetor permite inferir o conteúdo do relato.
--  * hnsw.ef_search: tamanho da lista de busca. Padrão 40; 100 melhora o recall
--    com custo pequeno de latência. Precisa ser >= LIMIT.
--  * hnsw.iterative_scan (pgvector 0.8+): continua varrendo o grafo quando o
--    filtro (WHERE model = ...) descarta candidatos, evitando resultado curto.
BEGIN;
SET LOCAL hnsw.ef_search = 100;
SET LOCAL hnsw.iterative_scan = relaxed_order;

-- $1 = vetor de consulta (768 dimensões), $2 = modelo, $3 = quantos
PREPARE relatos_parecidos(vector, text, int) AS
SELECT e.occurrence_id, e.occurrence_created_at,
       1 - (e.embedding <=> $1) AS similaridade
FROM app.occurrence_embeddings e
WHERE e.model = $2
ORDER BY e.embedding <=> $1
LIMIT $3;

EXECUTE relatos_parecidos(array_fill(0.01::real, ARRAY[768])::vector, 'modelo-768', 10);
COMMIT;

-- A partir de uma ocorrência conhecida: a subconsulta escalar vira parâmetro
-- (InitPlan) e o índice continua sendo usado.
PREPARE relatos_parecidos_com(uuid, timestamptz, int) AS
SELECT e.occurrence_id, 1 - (e.embedding <=> ref.v) AS similaridade
FROM app.occurrence_embeddings e,
     LATERAL (SELECT r.embedding AS v FROM app.occurrence_embeddings r
              WHERE r.occurrence_id = $1 AND r.occurrence_created_at = $2 LIMIT 1) ref
WHERE e.occurrence_id <> $1
ORDER BY e.embedding <=> (SELECT r.embedding FROM app.occurrence_embeddings r
                          WHERE r.occurrence_id = $1 AND r.occurrence_created_at = $2 LIMIT 1)
LIMIT $3;

EXECUTE relatos_parecidos_com('00000000-0000-0000-0000-000000000000', now(), 10);

-- -----------------------------------------------------------------------------
-- 5. SLA de atendimento por ponto
-- -----------------------------------------------------------------------------
-- Tempo até o ponto confirmar (acknowledged_at) e até encerrar, a partir da
-- criação do pedido. O filtro em occurrence_created_at e created_at poda partições.
-- Meta de exemplo: confirmar em até 2 minutos.
-- $1 = início, $2 = fim (intervalo de criação das ocorrências)
PREPARE sla_atendimento(timestamptz, timestamptz) AS
SELECT sp.public_id,
       sp.name,
       count(*)                                                         AS pedidos,
       count(*) FILTER (WHERE r.acknowledged_at IS NULL)                AS sem_confirmacao,
       round(percentile_cont(0.5) WITHIN GROUP (
               ORDER BY extract(epoch FROM r.acknowledged_at - o.created_at))::numeric, 1) AS p50_confirmacao_s,
       round(percentile_cont(0.9) WITHIN GROUP (
               ORDER BY extract(epoch FROM r.acknowledged_at - o.created_at))::numeric, 1) AS p90_confirmacao_s,
       round(100.0 * count(*) FILTER (WHERE r.acknowledged_at - o.created_at <= interval '2 minutes')
             / count(*), 1)                                             AS pct_dentro_meta,
       round(percentile_cont(0.5) WITHIN GROUP (
               ORDER BY extract(epoch FROM r.closed_at - o.created_at) / 60)::numeric, 1) AS p50_encerramento_min,
       mode() WITHIN GROUP (ORDER BY r.outcome_type)                     AS desfecho_mais_comum
FROM app.occurrence_recipients r
JOIN app.occurrences o
  ON o.id = r.occurrence_id AND o.created_at = r.occurrence_created_at
JOIN app.support_points sp ON sp.id = r.point_id
WHERE r.recipient_type = 'ponto'
  AND r.occurrence_created_at >= $1 AND r.occurrence_created_at < $2
  AND o.created_at            >= $1 AND o.created_at            < $2
GROUP BY sp.public_id, sp.name
ORDER BY pct_dentro_meta NULLS FIRST, pedidos DESC;

EXECUTE sla_atendimento(date_trunc('month', now()), now());

-- -----------------------------------------------------------------------------
-- 6. Partições: monitorar, criar futuras, mover antigas para cold
-- -----------------------------------------------------------------------------
-- 6.1 Partições DEFAULT devem estar vazias. Linha aqui = falta partição (alerta).
SELECT 'app.occurrences_default' AS particao, count(*) FROM app.occurrences_default
UNION ALL SELECT 'sec.user_sessions_default', count(*) FROM sec.user_sessions_default
UNION ALL SELECT 'audit.audit_logs_default', count(*) FROM audit.audit_logs_default;

-- 6.2 Diário (pg_cron):  SELECT cron.schedule('particoes', '0 3 * * *',
--                          $$SELECT app.ensure_future_partitions(3)$$);
SELECT * FROM app.ensure_future_partitions(3);

-- 6.3 Mensal, com o papel dono. Ordem garantida pela função: filhas antes das mães.
--     Antes, rode a anonimização (§7): anexos e embeddings da partição precisam
--     ter sido apagados, senão o DETACH da mãe falha pela FK.
--     Para mover para disco barato em vez de só mudar de schema:
--       CREATE TABLESPACE frio LOCATION '/mnt/hdd/pg_frio';
--       SELECT * FROM app.detach_expired_partitions(now(), 'frio');
SELECT * FROM app.detach_expired_partitions(now());

-- 6.4 Exportar cada tabela de archive para Parquet no object storage e apagar.
--     Opção A — extensão pg_parquet (CrunchyData), dentro do banco:
--       COPY archive.occurrences_p202511 TO 's3://ph-cold/occurrences/ano=2025/mes=11/part.parquet'
--         WITH (format 'parquet', compression 'zstd');
--     Opção B — DuckDB fora do banco (sem extensão no Postgres):
--       duckdb -c "ATTACH 'host=... dbname=ph user=ph_archiver' AS pg (TYPE postgres, READ_ONLY);
--                  COPY pg.archive.occurrences_p202511
--                  TO 's3://ph-cold/occurrences/ano=2025/mes=11/part.parquet' (FORMAT parquet, COMPRESSION zstd);"
--     Conferir contagem de linhas e checksum do arquivo, registrar no audit, e só então:
--       DROP TABLE archive.occurrences_p202511;
SELECT c.relname AS tabela_arquivada, pg_size_pretty(pg_total_relation_size(c.oid)) AS tamanho
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'archive' AND c.relkind = 'r'
ORDER BY c.relname;

-- 6.5 Sem bloquear escrita em produção, o DETACH pode ser feito fora de transação:
--       ALTER TABLE app.occurrences DETACH PARTITION app.occurrences_p202511 CONCURRENTLY;
--     (a função usa DETACH comum porque roda dentro de uma transação.)

-- -----------------------------------------------------------------------------
-- 7. LGPD: anonimização, exclusão a pedido, retenção
-- -----------------------------------------------------------------------------
-- 7.1 Diário, em lotes: ocorrências encerradas há mais de 12 meses perdem o vínculo
--     com a pessoa, relato, anexos, embeddings, trajeto e contatos. Repetir até 0.
SELECT app.anonymize_closed_occurrences(interval '12 months', 5000) AS anonimizadas;

-- 7.2 Trajeto: as partições de occurrence_locations são apagadas após 2 meses
--     (política 'drop'). Para respeitar trajectory_retention_days menor que isso:
DELETE FROM app.occurrence_locations l
USING app.occurrences o, app.privacy_preferences pp
WHERE l.occurrence_id = o.id AND l.occurrence_created_at = o.created_at
  AND pp.account_id = o.account_id
  AND o.closed_at IS NOT NULL
  AND o.closed_at < now() - make_interval(days => pp.trajectory_retention_days)
  AND l.occurrence_created_at < now() - make_interval(days => pp.trajectory_retention_days);

-- 7.3 Convites vencidos e chaves de idempotência antigas.
DELETE FROM app.contact_invites
WHERE accepted_at IS NULL AND expires_at < now() - interval '7 days';
DELETE FROM app.occurrence_idempotency WHERE created_at < now() - interval '7 days';

-- 7.4 Exclusão de conta a pedido da titular (crypto-shredding das DEKs):
--     SELECT app.erase_account('<account_id>');
SELECT app.erase_account('00000000-0000-0000-0000-000000000000') AS conta_apagada;  -- false: não existe

-- 7.5 Fila para o worker apagar objetos do storage.
SELECT storage_key FROM app.storage_deletion_queue WHERE done_at IS NULL ORDER BY requested_at LIMIT 500;

-- -----------------------------------------------------------------------------
-- 8. Verificar o encadeamento por hash do audit_logs (se ligado)
-- -----------------------------------------------------------------------------
-- Recalcula cada hash a partir do anterior. Qualquer linha retornada indica
-- adulteração ou lacuna na sequência.
WITH c AS (
  SELECT a.id, a.occurred_at, a.chain_seq, a.prev_hash, a.row_hash,
         lag(a.row_hash)  OVER (ORDER BY a.chain_seq) AS hash_anterior,
         lag(a.chain_seq) OVER (ORDER BY a.chain_seq) AS seq_anterior
  FROM audit.audit_logs a
  WHERE a.chain_seq IS NOT NULL
)
SELECT c.chain_seq, c.id, c.occurred_at
FROM c
JOIN audit.audit_logs a ON a.id = c.id AND a.occurred_at = c.occurred_at
WHERE (c.seq_anterior IS NOT NULL AND c.chain_seq <> c.seq_anterior + 1)
   OR (c.hash_anterior IS NOT NULL AND c.prev_hash <> c.hash_anterior)
   OR c.row_hash <> audit.compute_row_hash(a, c.prev_hash);
