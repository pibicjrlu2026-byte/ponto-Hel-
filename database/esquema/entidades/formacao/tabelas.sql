-- Formação básica dos pontos de apoio: tabelas
--
-- Um ponto só aparece no mapa depois de concluir a versão vigente do protocolo.
-- Quando sai uma versão nova, quem tinha concluído a anterior ganha um prazo
-- (grace_days da versão nova) para se atualizar. O estado é calculado na leitura
-- por app.point_training_status(); não há job de expiração.

CREATE TYPE app.training_event_type AS ENUM (
  'cadastro',          -- ponto criado, ainda fora do mapa
  'inicio',            -- abriu a formação pela primeira vez nesta versão
  'modulo_concluido',
  'concluida',
  'reprovada',
  'versao_publicada',  -- versão nova; metadata.due_at traz o prazo do ponto
  'notificada',        -- push enviado sobre a versão nova
  'vencida'            -- prazo passou sem atualizar (registrado na primeira leitura após o prazo)
);

CREATE TABLE app.training_protocol_versions (
  version         integer PRIMARY KEY CHECK (version > 0),
  title           text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  content         jsonb NOT NULL CHECK (jsonb_typeof(content -> 'modules') = 'array'),
  answer_key      jsonb NOT NULL CHECK (jsonb_typeof(answer_key) = 'object'),  -- {questionId: índice}
  content_sha256  bytea NOT NULL CHECK (octet_length(content_sha256) = 32),
  pass_percent    smallint NOT NULL DEFAULT 80 CHECK (pass_percent BETWEEN 50 AND 100),
  grace_days      smallint NOT NULL DEFAULT 30 CHECK (grace_days BETWEEN 1 AND 180),
  published_at    timestamptz NOT NULL DEFAULT now(),
  published_by    uuid NOT NULL REFERENCES sec.admin_users (id)
);

COMMENT ON TABLE app.training_protocol_versions IS
  'Versões publicadas do protocolo. Nunca editar uma versão: publicar outra.';

-- Uma linha por versão concluída. A conclusão mais recente define o selo.
CREATE TABLE app.support_point_trainings (
  point_id      uuid NOT NULL REFERENCES app.support_points (id) ON DELETE CASCADE,
  version       integer NOT NULL REFERENCES app.training_protocol_versions (version),
  score_percent smallint NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
  completed_at  timestamptz NOT NULL DEFAULT now(),
  completed_by  uuid NOT NULL REFERENCES sec.accounts (id),
  PRIMARY KEY (point_id, version)
);

-- Trilha de auditoria da formação: só INSERT. Os gatilhos registram cadastro,
-- conclusão e publicação sozinhos; a API registra início, módulos, reprovação e push.
CREATE TABLE app.training_events (
  id                uuid PRIMARY KEY DEFAULT uuidv7(),
  point_id          uuid NOT NULL REFERENCES app.support_points (id) ON DELETE CASCADE,
  version           integer REFERENCES app.training_protocol_versions (version),
  event_type        app.training_event_type NOT NULL,
  actor_account_id  uuid REFERENCES sec.accounts (id),
  actor_admin_id    uuid REFERENCES sec.admin_users (id),
  occurred_at       timestamptz NOT NULL DEFAULT now(),
  metadata          jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(metadata) = 'object'),
  CHECK (num_nonnulls(actor_account_id, actor_admin_id) <= 1)
);

COMMENT ON COLUMN app.training_events.metadata IS
  'Contexto do evento: score_percent, module_id, due_at, content_sha256, app_version. Sem IP nem dado pessoal.';
