-- Chaves de dados (envelope encryption): tabelas

-- A DEK (data encryption key) é gerada pela API, usada para cifrar e guardada aqui
-- só na forma "embrulhada" (cifrada pela KEK do KMS). A KEK nunca sai do KMS.
CREATE TABLE sec.data_keys (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  scope_type    text NOT NULL CHECK (scope_type IN ('conta', 'empresa', 'sistema')),
  scope_id      uuid,                                -- id da conta ou da empresa dona da chave
  kek_id        text NOT NULL CHECK (char_length(kek_id) BETWEEN 3 AND 200),
  kek_version   integer NOT NULL CHECK (kek_version > 0),
  wrapped_dek   bytea,                               -- DEK cifrada pela KEK; NULL após destruição
  algorithm     text NOT NULL DEFAULT 'pgp-sym-aes256'
                CHECK (algorithm IN ('pgp-sym-aes256', 'aes-256-gcm')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  rotated_at    timestamptz,
  destroyed_at  timestamptz,
  CHECK ((destroyed_at IS NULL) = (wrapped_dek IS NOT NULL)),
  CHECK (scope_type = 'sistema' OR scope_id IS NOT NULL)
);

COMMENT ON TABLE sec.data_keys IS
  'DEKs embrulhadas pela KEK do KMS (kek_id/kek_version). Destruir a DEK (crypto-shredding) torna ilegível todo dado cifrado com ela, inclusive em backups.';
