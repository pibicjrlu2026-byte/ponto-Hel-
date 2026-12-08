-- Auditoria: tabelas

CREATE TABLE audit.audit_logs (
  id           uuid NOT NULL DEFAULT uuidv7(),
  occurred_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  actor_type   audit.actor_type NOT NULL,
  actor_id     uuid,                                   -- sem FK: o log sobrevive à exclusão
  action       text NOT NULL CHECK (action ~ '^[a-z_]+\.[a-z_]+$'),
  entity_type  text NOT NULL CHECK (char_length(entity_type) <= 60),
  entity_id    text CHECK (char_length(entity_id) <= 120),
  reason       text CHECK (char_length(reason) <= 500),
  request_id   uuid,
  ip_address   inet,
  user_agent   text CHECK (char_length(user_agent) <= 512),
  details      jsonb NOT NULL DEFAULT '{}'::jsonb,     -- nunca PII nem texto decifrado
  chain_seq    bigint,                                 -- encadeamento por hash (opcional)
  prev_hash    bytea,
  row_hash     bytea,
  PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);

COMMENT ON TABLE audit.audit_logs IS
  'Trilha append-only. UPDATE/DELETE/TRUNCATE bloqueados por trigger; retenção só por DETACH de partição pelo dono.';

CREATE TABLE audit.chain_head (
  singleton  boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  last_seq   bigint NOT NULL DEFAULT 0,
  last_hash  bytea NOT NULL DEFAULT '\x00'::bytea
);

INSERT INTO audit.chain_head DEFAULT VALUES;   -- linha única: cabeça da cadeia
