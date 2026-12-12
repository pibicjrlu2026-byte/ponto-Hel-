-- Sessões e refresh tokens: tabelas

CREATE TABLE sec.user_sessions (
  id                uuid NOT NULL DEFAULT uuidv7(),
  created_at        timestamptz NOT NULL DEFAULT now(),
  account_id        uuid REFERENCES sec.accounts (id) ON DELETE CASCADE,
  admin_user_id     uuid REFERENCES sec.admin_users (id) ON DELETE CASCADE,
  device_id         uuid REFERENCES app.devices (id) ON DELETE SET NULL,
  interface         app.app_interface NOT NULL,     -- onde a sessão vale; ver sec.check_session_interface()
  token_hash        sec.sha256 NOT NULL,             -- SHA-256 do access token opaco atual
  access_expires_at timestamptz NOT NULL,            -- TTL curto (ex.: 15 min)
  expires_at        timestamptz NOT NULL,            -- validade absoluta da sessão (ex.: 90 dias)
  ip_address        inet,
  user_agent        text CHECK (char_length(user_agent) <= 512),
  last_seen_at      timestamptz NOT NULL DEFAULT now(),
  revoked_at        timestamptz,
  revoke_reason     text CHECK (char_length(revoke_reason) <= 60),
  PRIMARY KEY (id, created_at),
  CHECK (num_nonnulls(account_id, admin_user_id) = 1),
  CHECK ((admin_user_id IS NOT NULL) = (interface = 'backoffice')),
  CHECK (access_expires_at <= expires_at AND expires_at > created_at)
) PARTITION BY RANGE (created_at);

COMMENT ON COLUMN sec.user_sessions.interface IS
  'Interface do login. Conta de estabelecimento (parceira) só abre sessão em ''estabelecimento''; usuária só em ''usuaria''. Garantido por gatilho.';

COMMENT ON TABLE sec.user_sessions IS
  'Sessões (registro de acesso a aplicação, Marco Civil art. 15: manter IP/data por 6 meses). Só o hash do token.';

CREATE TABLE sec.refresh_tokens (
  id                  uuid NOT NULL DEFAULT uuidv7(),
  session_id          uuid NOT NULL,
  session_created_at  timestamptz NOT NULL,          -- chave de partição (mesmo mês da sessão)
  family_id           uuid NOT NULL,                 -- cadeia de rotação; reuso revoga a família
  parent_id           uuid,                          -- token que foi trocado por este
  replaced_by         uuid,                          -- token que substituiu este
  token_hash          sec.sha256 NOT NULL,
  issued_at           timestamptz NOT NULL DEFAULT now(),
  expires_at          timestamptz NOT NULL,
  used_at             timestamptz,
  revoked_at          timestamptz,
  revoke_reason       text CHECK (char_length(revoke_reason) <= 60),
  PRIMARY KEY (id, session_created_at),
  FOREIGN KEY (session_id, session_created_at)
    REFERENCES sec.user_sessions (id, created_at) ON DELETE CASCADE,
  FOREIGN KEY (replaced_by, session_created_at)
    REFERENCES sec.refresh_tokens (id, session_created_at),
  CHECK (expires_at > issued_at),
  CHECK (replaced_by IS NULL OR used_at IS NOT NULL)
) PARTITION BY RANGE (session_created_at);
