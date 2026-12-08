-- Contas, perfil e consentimento: tabelas

CREATE TABLE sec.accounts (
  id                  uuid PRIMARY KEY DEFAULT uuidv7(),
  account_type        app.account_type NOT NULL,
  cpf_bidx            sec.bidx UNIQUE,              -- login: HMAC(CPF). NULL só após exclusão
  bidx_key_version    smallint NOT NULL DEFAULT 1 CHECK (bidx_key_version > 0),
  password_hash       sec.argon2id_phc,             -- NULL só durante a migração (hash legado)
  password_changed_at timestamptz,
  status              app.account_status NOT NULL DEFAULT 'ativa',
  failed_login_count  smallint NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0),
  locked_until        timestamptz,
  last_login_at       timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz,
  UNIQUE (id, account_type),                        -- alvo de FKs que fixam o tipo da conta
  CHECK (status = 'excluida' OR cpf_bidx IS NOT NULL),
  CHECK ((status = 'excluida') = (deleted_at IS NOT NULL))
);

COMMENT ON TABLE sec.accounts IS
  'Identidade e credencial. Sem dado pessoal em claro: o CPF só aparece como blind index (HMAC) para login.';

COMMENT ON COLUMN sec.accounts.password_hash IS
  'Argon2id calculado na API (PHC com salt e parâmetros embutidos). Pepper opcional aplicado antes, guardado no KMS.';

-- Hash de senha legado do Firebase Auth (scrypt modificado). Aqui SIM há salt
-- separado, porque o formato exportado pelo Firebase traz hash e salt em campos
-- distintos. A linha é apagada no primeiro login (rehash para Argon2id).
CREATE TABLE sec.legacy_credentials (
  account_id        uuid PRIMARY KEY REFERENCES sec.accounts (id) ON DELETE CASCADE,
  firebase_uid      text NOT NULL UNIQUE,
  cpf_sha256        sec.sha256 NOT NULL UNIQUE,     -- e-mail sintético do Firebase: <sha256(cpf)>@cpf...
  scrypt_hash       bytea NOT NULL,
  scrypt_salt       bytea NOT NULL,
  scrypt_rounds     smallint NOT NULL,
  scrypt_mem_cost   smallint NOT NULL,
  imported_at       timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE sec.legacy_credentials IS
  'Temporária (migração Firestore). Apagar a linha ao migrar a senha; apagar a tabela após o prazo de reset forçado.';

-- Dados cadastrais cifrados (1:1 com a conta). Separados para: (a) manter
-- sec.accounts enxuta e sem PII; (b) permitir apagar/anonimizar sem tocar no resto.
CREATE TABLE sec.account_pii (
  account_id     uuid PRIMARY KEY REFERENCES sec.accounts (id) ON DELETE CASCADE,
  dek_id         uuid NOT NULL REFERENCES sec.data_keys (id),
  full_name_enc  bytea NOT NULL,
  cpf_enc        bytea,                              -- opcional: minimização (login só precisa do bidx)
  phone_enc      bytea,
  phone_bidx     sec.bidx UNIQUE,
  email_enc      bytea,
  email_bidx     sec.bidx UNIQUE,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CHECK ((phone_enc IS NULL) = (phone_bidx IS NULL)),
  CHECK ((email_enc IS NULL) = (email_bidx IS NULL))
);

COMMENT ON TABLE sec.account_pii IS 'PII cifrada com a DEK da conta. Busca por igualdade via *_bidx (HMAC), sem decifrar.';

CREATE TABLE app.user_profiles (
  account_id      uuid PRIMARY KEY,
  account_type    app.account_type NOT NULL DEFAULT 'usuaria' CHECK (account_type = 'usuaria'),
  preferred_locale text NOT NULL DEFAULT 'pt-BR' CHECK (preferred_locale ~ '^[a-z]{2}-[A-Z]{2}$'),
  ibge_city_code  integer NOT NULL DEFAULT 2704302 CHECK (ibge_city_code BETWEEN 1000000 AND 5399999), -- Maceió
  onboarded_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (account_id, account_type) REFERENCES sec.accounts (id, account_type) ON DELETE CASCADE
);

COMMENT ON TABLE app.user_profiles IS
  'Perfil da usuária. Não guardamos identidade de gênero: o app atende mulheres cis e trans sem exigir esse dado sensível (minimização, LGPD art. 6º III).';

CREATE TABLE app.privacy_preferences (
  account_id                uuid PRIMARY KEY REFERENCES app.user_profiles (account_id) ON DELETE CASCADE,
  share_live_location       boolean NOT NULL DEFAULT true,   -- enviar trajeto durante alerta
  show_name_to_point        boolean NOT NULL DEFAULT true,   -- ponto vê o nome ou só "uma usuária"
  discreet_notifications    boolean NOT NULL DEFAULT true,   -- push com texto neutro (sem "Ponto Helô")
  analytics_opt_in          boolean NOT NULL DEFAULT false,
  trajectory_retention_days smallint NOT NULL DEFAULT 30 CHECK (trajectory_retention_days BETWEEN 1 AND 90),
  updated_at                timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE app.privacy_preferences IS
  'Preferências de privacidade. O código do modo disfarce (calculadora) NÃO fica no servidor: ver README §3.6.';

CREATE TABLE app.consent_terms (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  purpose          app.consent_purpose NOT NULL,
  version          text NOT NULL CHECK (version ~ '^[0-9]{4}-[0-9]{2}(-[0-9a-z]+)?$'),
  document_url     text NOT NULL,
  document_sha256  sec.sha256 NOT NULL,              -- prova de qual texto foi aceito
  published_at     timestamptz NOT NULL DEFAULT now(),
  retired_at       timestamptz,
  UNIQUE (purpose, version)
);

-- Append-only: cada decisão (aceite ou revogação) é uma linha nova.
CREATE TABLE app.user_consents (
  id           uuid PRIMARY KEY DEFAULT uuidv7(),
  account_id   uuid NOT NULL REFERENCES sec.accounts (id) ON DELETE CASCADE,
  term_id      uuid NOT NULL REFERENCES app.consent_terms (id),
  granted      boolean NOT NULL,
  decided_at   timestamptz NOT NULL DEFAULT now(),
  app_version  text CHECK (char_length(app_version) <= 20)
);

COMMENT ON TABLE app.user_consents IS 'Histórico de consentimentos versionados. O estado atual é a última decisão por finalidade (view app.v_current_consents).';
