-- Aparelhos e tokens de push: tabelas

CREATE TABLE app.devices (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  account_id    uuid NOT NULL REFERENCES sec.accounts (id) ON DELETE CASCADE,
  platform      app.device_platform NOT NULL,
  push_token    text UNIQUE CHECK (char_length(push_token) BETWEEN 20 AND 4096),  -- FCM/APNs
  app_version   text CHECK (char_length(app_version) <= 20),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  created_at    timestamptz NOT NULL DEFAULT now(),
  revoked_at    timestamptz
);

COMMENT ON TABLE app.devices IS
  'Um registro por aparelho. O push token mora aqui (e não na sessão) para não duplicar e para ser invalidado num lugar só.';
