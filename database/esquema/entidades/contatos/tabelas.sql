-- Contatos de confiança e convites: tabelas

CREATE TABLE app.contact_invites (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  from_account_id  uuid NOT NULL REFERENCES sec.accounts (id) ON DELETE CASCADE,
  code_hash        sec.sha256 NOT NULL,              -- SHA-256 do código de 8 caracteres
  created_at       timestamptz NOT NULL DEFAULT now(),
  expires_at       timestamptz NOT NULL,
  accepted_by      uuid REFERENCES sec.accounts (id) ON DELETE SET NULL,
  accepted_at      timestamptz,
  revoked_at       timestamptz,
  CHECK (expires_at > created_at AND expires_at <= created_at + interval '2 days'),
  CHECK ((accepted_by IS NULL) = (accepted_at IS NULL)),
  CHECK (accepted_by IS DISTINCT FROM from_account_id)
);

CREATE TABLE app.trusted_contacts (
  id                  uuid PRIMARY KEY DEFAULT uuidv7(),
  owner_account_id    uuid NOT NULL REFERENCES sec.accounts (id) ON DELETE CASCADE,  -- quem é protegida
  contact_account_id  uuid REFERENCES sec.accounts (id) ON DELETE CASCADE,           -- contato com app
  invite_id           uuid REFERENCES app.contact_invites (id) ON DELETE SET NULL,
  -- Contato de emergência sem app (recebe SMS): nome e telefone cifrados.
  dek_id              uuid REFERENCES sec.data_keys (id),
  contact_name_enc    bytea,
  contact_phone_enc   bytea,
  contact_phone_bidx  sec.bidx,
  priority            smallint NOT NULL DEFAULT 1 CHECK (priority BETWEEN 1 AND 10),
  created_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (contact_account_id IS NOT NULL OR contact_phone_enc IS NOT NULL),
  CHECK (contact_account_id IS DISTINCT FROM owner_account_id),
  CHECK ((contact_phone_enc IS NULL) = (contact_phone_bidx IS NULL)),
  CHECK (contact_phone_enc IS NULL OR dek_id IS NOT NULL),
  UNIQUE (owner_account_id, contact_account_id),
  UNIQUE (owner_account_id, contact_phone_bidx)
);
