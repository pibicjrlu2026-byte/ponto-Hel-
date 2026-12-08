-- Ocorrências (pedidos de ajuda): tabelas

CREATE TABLE app.occurrences (
  id                    uuid NOT NULL DEFAULT uuidv7(),
  created_at            timestamptz NOT NULL DEFAULT now(),
  public_id             text NOT NULL DEFAULT app.new_public_id(),  -- protocolo mostrado à usuária
  account_id            uuid REFERENCES sec.accounts (id),          -- NULL só depois de anonimizada
  point_id              uuid REFERENCES app.support_points (id),    -- ponto relacionado (opcional)
  kind                  app.occurrence_kind NOT NULL,
  category              app.occurrence_category NOT NULL DEFAULT 'nao_informado',
  urgency               app.urgency_level NOT NULL DEFAULT 'alta',
  location              GEOGRAPHY(Point, 4326),
  location_accuracy_m   real CHECK (location_accuracy_m >= 0),
  location_recorded_at  timestamptz,
  report_enc            bytea,                                      -- relato cifrado (DEK da conta)
  dek_id                uuid REFERENCES sec.data_keys (id),
  status                app.occurrence_status NOT NULL DEFAULT 'aberta',
  status_changed_at     timestamptz NOT NULL DEFAULT now(),
  closed_at             timestamptz,
  anonymized_at         timestamptz,
  PRIMARY KEY (id, created_at),
  CHECK (report_enc IS NULL OR dek_id IS NOT NULL),
  CHECK ((status IN ('encerrada', 'cancelada')) = (closed_at IS NOT NULL)),
  CHECK (account_id IS NOT NULL OR anonymized_at IS NOT NULL),
  CHECK (anonymized_at IS NULL OR report_enc IS NULL)
) PARTITION BY RANGE (created_at);

COMMENT ON TABLE app.occurrences IS
  'Pedido de ajuda ou denúncia. Uma linha por pedido; os destinatários ficam em occurrence_recipients.';

COMMENT ON COLUMN app.occurrences.public_id IS
  'Protocolo aleatório (96 bits). Único na prática; não há UNIQUE porque índice único em tabela particionada exige a chave de partição.';

-- Idempotência do pedido de ajuda (a usuária pode tocar duas vezes, a rede pode
-- reenviar). Tabela pequena, não particionada; linhas apagadas após 7 dias.
CREATE TABLE app.occurrence_idempotency (
  account_id             uuid NOT NULL REFERENCES sec.accounts (id) ON DELETE CASCADE,
  idempotency_key        uuid NOT NULL,                          -- gerado no aparelho
  occurrence_id          uuid NOT NULL,
  occurrence_created_at  timestamptz NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, idempotency_key),
  FOREIGN KEY (occurrence_id, occurrence_created_at)
    REFERENCES app.occurrences (id, created_at) ON DELETE CASCADE
);

-- Destinatários do alerta: ponto(s) e contatos de confiança.
CREATE TABLE app.occurrence_recipients (
  id                     uuid NOT NULL DEFAULT uuidv7(),
  occurrence_id          uuid NOT NULL,
  occurrence_created_at  timestamptz NOT NULL,
  recipient_type         app.recipient_type NOT NULL,
  point_id               uuid REFERENCES app.support_points (id),
  contact_account_id     uuid REFERENCES sec.accounts (id),
  status                 app.recipient_status NOT NULL DEFAULT 'pendente',
  notified_at            timestamptz,
  acknowledged_at        timestamptz,
  acknowledged_by        uuid REFERENCES sec.accounts (id),
  closed_at              timestamptz,
  closed_by              uuid REFERENCES sec.accounts (id),
  outcome_type           app.outcome_type,
  outcome_note_enc       bytea,                     -- observação de quem atendeu (até 500 caracteres)
  dek_id                 uuid REFERENCES sec.data_keys (id),
  PRIMARY KEY (id, occurrence_created_at),
  FOREIGN KEY (occurrence_id, occurrence_created_at)
    REFERENCES app.occurrences (id, created_at) ON DELETE CASCADE,
  UNIQUE NULLS NOT DISTINCT (occurrence_id, occurrence_created_at, point_id, contact_account_id),
  CHECK ((recipient_type = 'ponto') = (point_id IS NOT NULL)),
  CHECK ((recipient_type = 'contato') = (contact_account_id IS NOT NULL)),
  CHECK (status <> 'encerrada' OR (outcome_type IS NOT NULL AND closed_at IS NOT NULL)),
  CHECK (outcome_note_enc IS NULL OR dek_id IS NOT NULL)
) PARTITION BY RANGE (occurrence_created_at);

COMMENT ON TABLE app.occurrence_recipients IS
  'Quem foi notificado e o desfecho registrado por quem atendeu. Depois de encerrada, a linha não muda (trigger).';

-- Histórico de movimentação (status da ocorrência e de cada destinatário).
CREATE TABLE app.occurrence_status_history (
  id                     uuid NOT NULL DEFAULT uuidv7(),
  occurrence_id          uuid NOT NULL,
  occurrence_created_at  timestamptz NOT NULL,
  recipient_id           uuid,                       -- NULL = mudança da ocorrência
  from_status            text,
  to_status              text NOT NULL,
  changed_at             timestamptz NOT NULL DEFAULT now(),
  actor_account_id       uuid,                       -- sem FK: histórico sobrevive à conta
  actor_admin_id         uuid,
  PRIMARY KEY (id, occurrence_created_at),
  FOREIGN KEY (occurrence_id, occurrence_created_at)
    REFERENCES app.occurrences (id, created_at) ON DELETE CASCADE
) PARTITION BY RANGE (occurrence_created_at);

-- Trajeto durante o alerta, recebido em lotes. Retenção curta (ver README §6).
CREATE TABLE app.occurrence_locations (
  id                     bigint GENERATED ALWAYS AS IDENTITY,
  occurrence_id          uuid NOT NULL,
  occurrence_created_at  timestamptz NOT NULL,
  batch_id               uuid NOT NULL,             -- um POST do aparelho = um lote
  seq                    smallint NOT NULL CHECK (seq >= 0),
  location               GEOGRAPHY(Point, 4326) NOT NULL,
  accuracy_m             real CHECK (accuracy_m >= 0),
  recorded_at            timestamptz NOT NULL,      -- relógio do aparelho
  received_at            timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id, occurrence_created_at),
  FOREIGN KEY (occurrence_id, occurrence_created_at)
    REFERENCES app.occurrences (id, created_at) ON DELETE CASCADE,
  UNIQUE (occurrence_id, occurrence_created_at, batch_id, seq),   -- reenvio do lote não duplica
  CHECK (recorded_at <= received_at + interval '5 minutes')
) PARTITION BY RANGE (occurrence_created_at);

-- Última posição conhecida por conta (usada para recusar saltos impossíveis).
CREATE TABLE app.last_known_locations (
  account_id   uuid PRIMARY KEY REFERENCES sec.accounts (id) ON DELETE CASCADE,
  location     GEOGRAPHY(Point, 4326) NOT NULL,
  accuracy_m   real CHECK (accuracy_m >= 0),
  recorded_at  timestamptz NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- Registro de envios de push (antigo notifications/{id}).
CREATE TABLE app.push_deliveries (
  id                     bigint GENERATED ALWAYS AS IDENTITY,
  recipient_id           uuid NOT NULL,
  occurrence_created_at  timestamptz NOT NULL,
  device_id              uuid REFERENCES app.devices (id) ON DELETE SET NULL,
  status                 app.push_status NOT NULL,
  provider_message_id    text CHECK (char_length(provider_message_id) <= 200),
  error_code             text CHECK (char_length(error_code) <= 60),
  created_at             timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id, occurrence_created_at),
  FOREIGN KEY (recipient_id, occurrence_created_at)
    REFERENCES app.occurrence_recipients (id, occurrence_created_at) ON DELETE CASCADE
) PARTITION BY RANGE (occurrence_created_at);

-- Anexos/evidências. O arquivo fica no object storage, cifrado com a DEK.
CREATE TABLE app.occurrence_attachments (
  id                     uuid PRIMARY KEY DEFAULT uuidv7(),
  occurrence_id          uuid NOT NULL,
  occurrence_created_at  timestamptz NOT NULL,
  storage_key            text NOT NULL UNIQUE CHECK (storage_key ~ '^[A-Za-z0-9/_.-]+$' AND char_length(storage_key) BETWEEN 10 AND 300),
  sha256                 sec.sha256 NOT NULL,          -- integridade e cadeia de custódia
  mime_type              text NOT NULL CHECK (mime_type IN (
                           'image/jpeg', 'image/png', 'image/webp', 'audio/mp4', 'audio/mpeg',
                           'audio/ogg', 'video/mp4', 'application/pdf')),
  size_bytes             bigint NOT NULL CHECK (size_bytes BETWEEN 1 AND 52428800),  -- até 50 MiB
  exif_stripped          boolean NOT NULL CHECK (exif_stripped),  -- só aceita arquivo já limpo
  dek_id                 uuid NOT NULL REFERENCES sec.data_keys (id),
  uploaded_at            timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (occurrence_id, occurrence_created_at)
    REFERENCES app.occurrences (id, created_at) ON DELETE CASCADE,
  UNIQUE (occurrence_id, sha256)
);

COMMENT ON COLUMN app.occurrence_attachments.exif_stripped IS
  'A API remove EXIF/GPS antes do upload e grava true. O CHECK impede registrar arquivo não limpo.';

-- Embeddings dos relatos: tabela separada para não carregar 3 KB de vetor em cada
-- leitura da tabela quente de ocorrências.
CREATE TABLE app.occurrence_embeddings (
  occurrence_id          uuid NOT NULL,
  occurrence_created_at  timestamptz NOT NULL,
  model                  text NOT NULL CHECK (char_length(model) <= 80),
  embedding              vector(768) NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (occurrence_id, occurrence_created_at, model),
  FOREIGN KEY (occurrence_id, occurrence_created_at)
    REFERENCES app.occurrences (id, created_at) ON DELETE CASCADE
);

COMMENT ON TABLE app.occurrence_embeddings IS
  'Vetor derivado do relato. É dado sensível (permite inferir conteúdo): mesmo acesso restrito do relato, apagado na anonimização.';

-- Fila de objetos a apagar no storage (anonimização/exclusão).
CREATE TABLE app.storage_deletion_queue (
  storage_key   text PRIMARY KEY,
  requested_at  timestamptz NOT NULL DEFAULT now(),
  done_at       timestamptz
);
