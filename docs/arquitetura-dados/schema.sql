-- =============================================================================
-- Ponto Helô — esquema PostgreSQL (alvo de escala e analytics)
-- =============================================================================
-- Requisitos: PostgreSQL 18+ (uuidv7() nativo), PostGIS 3.4+, pgvector 0.8+,
-- pgcrypto. Em PostgreSQL 17 ou anterior, troque uuidv7() por gen_random_uuid().
--
-- Ordem do arquivo:
--   0. extensões, schemas e papéis
--   1. tipos ENUM e domínios
--   2. funções auxiliares sem dependência de tabela
--   3. tabelas (segurança, pessoas, parceiros, horários, ocorrências, avaliações,
--      RBAC, auditoria, staging)
--   4. índices
--   5. funções que dependem de tabelas (horários, RLS, partições, LGPD, sessão)
--   6. triggers
--   7. partições iniciais
--   8. RLS
--   9. permissões
--  10. dados de referência (seeds)
--
-- Convenções:
--   * *_enc  = texto cifrado (envelope encryption; ver README §3). Nunca texto claro.
--   * *_bidx = blind index: HMAC-SHA256 do valor normalizado, 32 bytes.
--   * *_hash = SHA-256 de um segredo aleatório (tokens). Nunca o token.
--   * Tabelas particionadas têm PK composta (id, coluna_de_partição): é exigência
--     do PostgreSQL. As filhas de app.occurrences levam occurrence_created_at para
--     a FK composta e são particionadas pela mesma coluna, no mesmo mês.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Extensões, schemas e papéis
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;

CREATE SCHEMA IF NOT EXISTS app;      -- dados transacionais do produto
CREATE SCHEMA IF NOT EXISTS sec;      -- identidade, credenciais, chaves, RBAC
CREATE SCHEMA IF NOT EXISTS audit;    -- trilha de auditoria imutável
CREATE SCHEMA IF NOT EXISTS staging;  -- cargas de bases oficiais (ETL)
CREATE SCHEMA IF NOT EXISTS archive;  -- partições desanexadas aguardando exportação

COMMENT ON SCHEMA app IS 'Dados transacionais do app Ponto Helô.';
COMMENT ON SCHEMA sec IS 'Contas, credenciais (só hashes), chaves de dados cifradas, sessões e RBAC.';
COMMENT ON SCHEMA audit IS 'Trilha de auditoria append-only. UPDATE/DELETE/TRUNCATE bloqueados por trigger.';
COMMENT ON SCHEMA staging IS 'Área de pouso do ETL. Nada aqui é lido pelo app.';
COMMENT ON SCHEMA archive IS 'Partições frias já desanexadas, antes de exportar para Parquet e apagar.';

-- Papéis de grupo (NOLOGIN). Os logins reais herdam deles.
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['ph_api', 'ph_backoffice', 'ph_etl', 'ph_dw_export'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOBYPASSRLS', r);
    END IF;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 1. Tipos ENUM e domínios
-- -----------------------------------------------------------------------------
CREATE TYPE app.account_type        AS ENUM ('usuaria', 'parceira');
CREATE TYPE app.account_status      AS ENUM ('ativa', 'bloqueada', 'exclusao_solicitada', 'excluida');
CREATE TYPE app.verification_status AS ENUM ('pendente', 'em_analise', 'verificada', 'rejeitada', 'suspensa');
CREATE TYPE app.point_status        AS ENUM ('pendente', 'liberado', 'bloqueado');
CREATE TYPE app.staff_role          AS ENUM ('responsavel', 'atendente');
CREATE TYPE app.occurrence_kind     AS ENUM ('pedido_ajuda', 'denuncia');
CREATE TYPE app.occurrence_category AS ENUM (
  'violencia_fisica', 'violencia_psicologica', 'violencia_sexual', 'violencia_patrimonial',
  'violencia_moral', 'assedio', 'perseguicao', 'ameaca', 'nao_informado', 'outro');
CREATE TYPE app.urgency_level       AS ENUM ('baixa', 'media', 'alta', 'critica');
CREATE TYPE app.occurrence_status   AS ENUM ('aberta', 'reconhecida', 'em_atendimento', 'encerrada', 'cancelada');
CREATE TYPE app.recipient_type      AS ENUM ('ponto', 'contato');
CREATE TYPE app.recipient_status    AS ENUM ('pendente', 'notificada', 'reconhecida', 'encerrada', 'falhou');
CREATE TYPE app.outcome_type        AS ENUM ('acolhida', 'policia', 'saude', 'familia', 'sem_contato', 'outro');
CREATE TYPE app.moderation_status   AS ENUM ('pendente', 'aprovada', 'rejeitada', 'sinalizada');
CREATE TYPE app.device_platform     AS ENUM ('android', 'ios');
CREATE TYPE app.push_status         AS ENUM ('enviada', 'falhou', 'token_invalido');
CREATE TYPE app.consent_purpose     AS ENUM (
  'termos_uso', 'politica_privacidade', 'localizacao_alerta', 'contatos_confianca', 'analytics_agregado');
CREATE TYPE app.official_unit_type  AS ENUM (
  'deam', 'cram', 'casa_mulher_brasileira', 'defensoria', 'juizado_violencia_domestica',
  'hospital_referencia', 'centro_referencia_lgbt', 'outro');
CREATE TYPE audit.actor_type        AS ENUM ('admin', 'conta', 'sistema', 'etl');

-- 32 bytes exatos (HMAC-SHA256 / SHA-256).
CREATE DOMAIN sec.bidx   AS bytea CHECK (octet_length(VALUE) = 32);
CREATE DOMAIN sec.sha256 AS bytea CHECK (octet_length(VALUE) = 32);
-- CNPJ: 12 posições alfanuméricas + 2 dígitos verificadores (formato alfanumérico
-- da Receita a partir de 2026; os numéricos antigos continuam válidos).
CREATE DOMAIN app.cnpj   AS text  CHECK (VALUE ~ '^[0-9A-Z]{12}[0-9]{2}$');
CREATE DOMAIN app.cep    AS text  CHECK (VALUE ~ '^[0-9]{8}$');
-- Telefone público do ponto (não é dado pessoal da usuária), formato E.164.
CREATE DOMAIN app.phone_e164 AS text CHECK (VALUE ~ '^\+[1-9][0-9]{7,14}$');
-- PHC do Argon2id: $argon2id$v=19$m=<KiB>,t=<iterações>,p=<paralelismo>$<salt>$<hash>
CREATE DOMAIN sec.argon2id_phc AS text
  CHECK (VALUE ~ '^\$argon2id\$v=19\$m=[0-9]+,t=[0-9]+,p=[0-9]+\$[A-Za-z0-9+/]{16,}\$[A-Za-z0-9+/]{32,}$');

COMMENT ON DOMAIN sec.argon2id_phc IS
  'Hash de senha no formato PHC do Argon2id. Salt e parâmetros estão dentro da string; por isso não existe coluna password_salt.';

-- -----------------------------------------------------------------------------
-- 2. Funções auxiliares (sem dependência de tabela)
-- -----------------------------------------------------------------------------

-- Conta autenticada na transação atual. A API faz, a cada transação:
--   SET LOCAL app.account_id = '<uuid>';   (funciona com pgBouncer em modo transaction)
CREATE FUNCTION app.current_account_id() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT nullif(current_setting('app.account_id', true), '')::uuid
$$;

CREATE FUNCTION app.current_admin_id() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT nullif(current_setting('app.admin_id', true), '')::uuid
$$;

-- Protocolo público da ocorrência: 96 bits aleatórios em hexadecimal.
-- Não é sequencial (não revela volume) e não carrega data.
CREATE FUNCTION app.new_public_id() RETURNS text
LANGUAGE sql VOLATILE AS $$
  SELECT 'PH' || upper(encode(public.gen_random_bytes(12), 'hex'))
$$;

CREATE FUNCTION app.tg_set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

-- -----------------------------------------------------------------------------
-- 3. Tabelas
-- -----------------------------------------------------------------------------

-- 3.1 Chaves de dados (envelope encryption) ------------------------------------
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

-- 3.2 Administradoras do backoffice ---------------------------------------------
CREATE TABLE sec.admin_users (
  id             uuid PRIMARY KEY DEFAULT uuidv7(),
  email          text NOT NULL UNIQUE CHECK (email = lower(email) AND email ~ '^[^@\s]+@[^@\s]+$'),
  display_name   text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  password_hash  sec.argon2id_phc NOT NULL,
  mfa_secret_enc bytea NOT NULL,                      -- TOTP/WebAuthn: MFA obrigatório
  mfa_dek_id     uuid NOT NULL REFERENCES sec.data_keys (id),
  status         text NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'suspensa', 'desligada')),
  last_login_at  timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE sec.admin_users IS 'Equipe interna (aprovação de pontos, moderação, DPO). Separada das contas do app.';

-- 3.3 Contas do app (usuárias e parceiras) --------------------------------------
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

-- 3.4 Perfil da usuária, preferências e consentimento --------------------------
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

-- 3.5 Contatos de confiança e convites ------------------------------------------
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

-- 3.6 Aparelhos e tokens de push -----------------------------------------------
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

-- 3.7 Sessões e refresh tokens (particionadas por mês) --------------------------
CREATE TABLE sec.user_sessions (
  id                uuid NOT NULL DEFAULT uuidv7(),
  created_at        timestamptz NOT NULL DEFAULT now(),
  account_id        uuid REFERENCES sec.accounts (id) ON DELETE CASCADE,
  admin_user_id     uuid REFERENCES sec.admin_users (id) ON DELETE CASCADE,
  device_id         uuid REFERENCES app.devices (id) ON DELETE SET NULL,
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
  CHECK (access_expires_at <= expires_at AND expires_at > created_at)
) PARTITION BY RANGE (created_at);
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

-- 3.8 Empresas parceiras, pontos de apoio e equipe ------------------------------
CREATE TABLE app.partner_companies (
  id                   uuid PRIMARY KEY DEFAULT uuidv7(),
  cnpj                 app.cnpj NOT NULL UNIQUE,
  legal_name           text NOT NULL CHECK (char_length(legal_name) BETWEEN 2 AND 150),  -- razão social
  trade_name           text CHECK (char_length(trade_name) <= 80),                        -- nome fantasia
  owner_account_id     uuid NOT NULL,
  owner_account_type   app.account_type NOT NULL DEFAULT 'parceira' CHECK (owner_account_type = 'parceira'),
  verification_status  app.verification_status NOT NULL DEFAULT 'pendente',
  receita_situacao     text CHECK (char_length(receita_situacao) <= 30), -- vindo do ETL (ATIVA, BAIXADA...)
  verified_at          timestamptz,
  verified_by          uuid REFERENCES sec.admin_users (id),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (owner_account_id, owner_account_type) REFERENCES sec.accounts (id, account_type),
  CHECK (verification_status <> 'verificada' OR (verified_at IS NOT NULL AND verified_by IS NOT NULL))
);
COMMENT ON COLUMN app.partner_companies.legal_name IS
  'Razão social. Para MEI a Receita costuma incluir nome e CPF do titular: o ETL remove o CPF antes de gravar.';

CREATE TABLE app.support_points (
  id                   uuid PRIMARY KEY DEFAULT uuidv7(),
  public_id            text NOT NULL UNIQUE DEFAULT lower(encode(public.gen_random_bytes(6), 'hex'))
                       CHECK (public_id ~ '^[0-9a-z]{8,16}$'),
  company_id           uuid NOT NULL REFERENCES app.partner_companies (id),
  name                 text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  activity             text CHECK (char_length(activity) <= 80),
  address_street       text NOT NULL CHECK (char_length(address_street) BETWEEN 2 AND 120),
  address_number       text CHECK (char_length(address_number) <= 10),
  address_complement   text CHECK (char_length(address_complement) <= 60),
  address_district     text NOT NULL CHECK (char_length(address_district) BETWEEN 2 AND 60),  -- bairro
  address_city         text NOT NULL DEFAULT 'Maceió',
  address_state        char(2) NOT NULL DEFAULT 'AL' CHECK (address_state ~ '^[A-Z]{2}$'),
  address_postal_code  app.cep,
  ibge_city_code       integer NOT NULL DEFAULT 2704302,
  location             GEOGRAPHY(Point, 4326) NOT NULL,
  phone                app.phone_e164,
  capacity             smallint CHECK (capacity > 0),     -- pessoas acolhidas ao mesmo tempo
  status               app.point_status NOT NULL DEFAULT 'pendente',
  closed_on_holidays   boolean NOT NULL DEFAULT false,
  timezone             text NOT NULL DEFAULT 'America/Maceio',
  approved_at          timestamptz,
  approved_by          uuid REFERENCES sec.admin_users (id),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'liberado' OR approved_at IS NOT NULL)
);
COMMENT ON TABLE app.support_points IS 'Unidade física de uma empresa parceira onde a usuária pode ser acolhida. Público só quando liberado.';
COMMENT ON COLUMN app.support_points.location IS 'GEOGRAPHY(Point,4326): distâncias em metros sobre o esferoide.';

CREATE TABLE app.support_types (
  code        text PRIMARY KEY CHECK (code ~ '^[a-z_]{3,40}$'),
  label       text NOT NULL,
  description text
);

CREATE TABLE app.support_point_types (
  point_id   uuid NOT NULL REFERENCES app.support_points (id) ON DELETE CASCADE,
  type_code  text NOT NULL REFERENCES app.support_types (code),
  PRIMARY KEY (point_id, type_code)
);

CREATE TABLE app.support_point_staff (
  id            uuid PRIMARY KEY DEFAULT uuidv7(),
  point_id      uuid NOT NULL REFERENCES app.support_points (id) ON DELETE CASCADE,
  account_id    uuid NOT NULL,
  account_type  app.account_type NOT NULL DEFAULT 'parceira' CHECK (account_type = 'parceira'),
  staff_role    app.staff_role NOT NULL DEFAULT 'atendente',
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (account_id, account_type) REFERENCES sec.accounts (id, account_type) ON DELETE CASCADE,
  UNIQUE (point_id, account_id)
);

-- 3.9 Horários, exceções e feriados --------------------------------------------
-- day_of_week segue EXTRACT(DOW): 0 = domingo ... 6 = sábado.
-- closes_at < opens_at significa que o turno passa da meia-noite (ex.: 22:00–06:00).
-- closes_at = '00:00' fecha à meia-noite (ex.: 18:00–00:00).
CREATE TABLE app.support_point_hours (
  id           uuid PRIMARY KEY DEFAULT uuidv7(),
  point_id     uuid NOT NULL REFERENCES app.support_points (id) ON DELETE CASCADE,
  day_of_week  smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  opens_at     time,
  closes_at    time,
  is_24h       boolean NOT NULL DEFAULT false,
  CHECK (
    (is_24h AND opens_at IS NULL AND closes_at IS NULL)
    OR (NOT is_24h AND opens_at IS NOT NULL AND closes_at IS NOT NULL AND opens_at <> closes_at)
  ),
  UNIQUE NULLS NOT DISTINCT (point_id, day_of_week, opens_at)
);
COMMENT ON TABLE app.support_point_hours IS 'Horário regular semanal. Vários turnos por dia são várias linhas.';

CREATE TABLE app.support_point_hour_exceptions (
  id              uuid PRIMARY KEY DEFAULT uuidv7(),
  point_id        uuid NOT NULL REFERENCES app.support_points (id) ON DELETE CASCADE,
  exception_date  date NOT NULL,
  is_closed       boolean NOT NULL DEFAULT false,
  opens_at        time,
  closes_at       time,
  is_24h          boolean NOT NULL DEFAULT false,
  reason          text CHECK (char_length(reason) <= 120),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (is_closed AND NOT is_24h AND opens_at IS NULL AND closes_at IS NULL)
    OR (NOT is_closed AND is_24h AND opens_at IS NULL AND closes_at IS NULL)
    OR (NOT is_closed AND NOT is_24h AND opens_at IS NOT NULL AND closes_at IS NOT NULL AND opens_at <> closes_at)
  ),
  UNIQUE NULLS NOT DISTINCT (point_id, exception_date, opens_at)
);
COMMENT ON TABLE app.support_point_hour_exceptions IS
  'Exceções por data. Se existe linha para a data, ela substitui o horário regular (e o feriado) daquele dia.';

CREATE TABLE app.holidays (
  holiday_date  date NOT NULL,
  scope         text NOT NULL CHECK (scope IN ('nacional', 'estadual', 'municipal')),
  ibge_code     integer,                              -- 27 = AL; 2704302 = Maceió; NULL = nacional
  name          text NOT NULL,
  PRIMARY KEY (holiday_date, scope, name),
  CHECK ((scope = 'nacional') = (ibge_code IS NULL))
);

-- 3.10 Serviços públicos da rede (vindos do ETL) --------------------------------
CREATE TABLE app.official_service_units (
  id                uuid PRIMARY KEY DEFAULT uuidv7(),
  source            text NOT NULL,                    -- ex.: 'sesp_al', 'ministerio_mulheres'
  source_record_id  text NOT NULL,
  unit_type         app.official_unit_type NOT NULL,
  name              text NOT NULL,
  address_line      text,
  address_district  text,
  ibge_city_code    integer NOT NULL,
  location          GEOGRAPHY(Point, 4326),
  geocode_precision text CHECK (geocode_precision IN ('rooftop', 'interpolado', 'logradouro', 'bairro', 'manual')),
  phone             app.phone_e164,
  is_24h            boolean,
  hours_text        text,
  last_verified_at  timestamptz NOT NULL,
  active            boolean NOT NULL DEFAULT true,
  UNIQUE (source, source_record_id)
);
COMMENT ON TABLE app.official_service_units IS 'DEAM, CRAM, Casa da Mulher Brasileira etc. Só dados institucionais públicos.';

-- 3.11 Ocorrências (pedidos de ajuda e denúncias) — particionada por mês -------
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

-- 3.12 Avaliações dos pontos (não públicas) ------------------------------------
CREATE TABLE app.point_reviews (
  id                 uuid PRIMARY KEY DEFAULT uuidv7(),
  point_id           uuid NOT NULL REFERENCES app.support_points (id) ON DELETE CASCADE,
  author_account_id  uuid NOT NULL,
  author_type        app.account_type NOT NULL DEFAULT 'usuaria' CHECK (author_type = 'usuaria'),
  rating             smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment_enc        bytea,                          -- até 500 caracteres antes de cifrar
  dek_id             uuid REFERENCES sec.data_keys (id),
  felt_safe          boolean,                        -- "me senti segura"
  felt_welcomed      boolean,                        -- "fui bem acolhida"
  safety_concern     boolean NOT NULL DEFAULT false, -- relato de risco no ponto: prioridade na moderação
  moderation_status  app.moderation_status NOT NULL DEFAULT 'pendente',
  moderated_by       uuid REFERENCES sec.admin_users (id),
  moderated_at       timestamptz,
  embedding          vector(768),
  embedding_model    text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (author_account_id, author_type) REFERENCES sec.accounts (id, account_type) ON DELETE CASCADE,
  UNIQUE (point_id, author_account_id),
  CHECK (comment_enc IS NULL OR dek_id IS NOT NULL),
  CHECK ((embedding IS NULL) = (embedding_model IS NULL)),
  -- aprovada/rejeitada exigem quem moderou e quando
  CHECK (moderation_status IN ('pendente', 'sinalizada')
         OR (moderated_at IS NOT NULL AND moderated_by IS NOT NULL))
);
COMMENT ON TABLE app.point_reviews IS
  'Uma avaliação por usuária e ponto. Não é pública; o ponto só vê agregados com k >= 5 (view app.v_point_review_summary).';

-- 3.13 RBAC do backoffice -------------------------------------------------------
CREATE TABLE sec.roles (
  code         text PRIMARY KEY CHECK (code ~ '^[a-z_]{3,40}$'),
  description  text NOT NULL
);

CREATE TABLE sec.permissions (
  code         text PRIMARY KEY CHECK (code ~ '^[a-z_]+\.[a-z_]+$'),
  description  text NOT NULL
);

CREATE TABLE sec.role_permissions (
  role_code        text NOT NULL REFERENCES sec.roles (code) ON DELETE CASCADE,
  permission_code  text NOT NULL REFERENCES sec.permissions (code) ON DELETE CASCADE,
  PRIMARY KEY (role_code, permission_code)
);

CREATE TABLE sec.admin_user_roles (
  admin_user_id  uuid NOT NULL REFERENCES sec.admin_users (id) ON DELETE CASCADE,
  role_code      text NOT NULL REFERENCES sec.roles (code),
  granted_by     uuid REFERENCES sec.admin_users (id),
  granted_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz,                         -- acesso temporário (ex.: auditoria externa)
  PRIMARY KEY (admin_user_id, role_code),
  CHECK (granted_by IS DISTINCT FROM admin_user_id)   -- ninguém se autoconcede papel
);

-- 3.14 Auditoria (particionada, imutável) ---------------------------------------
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

-- 3.15 Política de partições (lida pelas funções de manutenção) -----------------
CREATE TABLE app.partition_policies (
  parent_table    regclass PRIMARY KEY,
  hot_months      smallint NOT NULL CHECK (hot_months BETWEEN 1 AND 120),
  on_expire       text NOT NULL CHECK (on_expire IN ('archive', 'drop')),
  archive_order   smallint NOT NULL,                  -- filhas antes das mães (FK)
  block_truncate  boolean NOT NULL DEFAULT false
);
COMMENT ON TABLE app.partition_policies IS
  'Quantos meses cada tabela fica quente e o que fazer depois: archive (detach + Parquet) ou drop (apagar).';

-- 3.16 Staging do ETL -----------------------------------------------------------
CREATE TABLE staging.raw_official_units (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source           text NOT NULL,
  source_file_sha256 sec.sha256 NOT NULL,
  source_record_id text,
  payload          jsonb NOT NULL,
  fetched_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE staging.official_units_clean (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  raw_id             bigint NOT NULL REFERENCES staging.raw_official_units (id) ON DELETE CASCADE,
  source             text NOT NULL,
  source_record_id   text NOT NULL,
  unit_type          app.official_unit_type NOT NULL,
  name_normalized    text NOT NULL,
  address_line       text,
  address_district   text,
  ibge_city_code     integer NOT NULL,
  phone              app.phone_e164,
  location           GEOGRAPHY(Point, 4326),
  geocode_precision  text,
  geocode_score      real CHECK (geocode_score BETWEEN 0 AND 1),
  dedup_cluster_id   bigint,                         -- registros que representam a mesma unidade
  needs_review       boolean NOT NULL DEFAULT false,
  loaded_at          timestamptz
);

CREATE TABLE staging.receita_cnpj (
  cnpj               app.cnpj PRIMARY KEY,
  legal_name         text NOT NULL,                  -- já sem CPF de MEI
  trade_name         text,
  situacao_cadastral text NOT NULL,
  cnae_principal     text,
  ibge_city_code     integer,
  reference_date     date NOT NULL
);
COMMENT ON TABLE staging.receita_cnpj IS
  'Recorte dos Dados Abertos do CNPJ (só AL). Não importamos o quadro de sócios: não é necessário para verificar a empresa.';

-- -----------------------------------------------------------------------------
-- 4. Índices
-- -----------------------------------------------------------------------------
-- Regras gerais (ver README §4):
--  * B-Tree: padrão para igualdade + intervalo + ordenação, e obrigatório para UNIQUE.
--  * HASH: só igualdade, em chave larga e aleatória sem UNIQUE (tokens, protocolo).
--  * GiST: GEOGRAPHY (ST_DWithin e KNN com <->).
--  * HNSW: vetores (distância de cosseno).
--  * BRIN: colunas de tempo em tabelas append-only (índice minúsculo).
--  * Índices em tabela particionada são criados em cada partição automaticamente.

-- Contas, convites, aparelhos
CREATE INDEX contact_invites_code_hash_hix ON app.contact_invites USING hash (code_hash);
CREATE INDEX contact_invites_pending_ix    ON app.contact_invites (from_account_id)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;
CREATE INDEX trusted_contacts_contact_ix   ON app.trusted_contacts (contact_account_id)
  WHERE contact_account_id IS NOT NULL;
CREATE INDEX devices_account_active_ix     ON app.devices (account_id) WHERE revoked_at IS NULL;
CREATE INDEX user_consents_account_ix      ON app.user_consents (account_id, term_id, decided_at DESC);

-- Sessões e tokens: busca só por igualdade do hash -> HASH (sem UNIQUE: colisão
-- de SHA-256 de 256 bits aleatórios é desprezível).
CREATE INDEX user_sessions_token_hash_hix   ON sec.user_sessions USING hash (token_hash);
CREATE INDEX user_sessions_account_active_ix ON sec.user_sessions (account_id, created_at DESC)
  WHERE revoked_at IS NULL;
CREATE INDEX refresh_tokens_token_hash_hix  ON sec.refresh_tokens USING hash (token_hash);
CREATE INDEX refresh_tokens_family_ix       ON sec.refresh_tokens (family_id);

-- Parceiros e pontos
CREATE INDEX partner_companies_owner_ix ON app.partner_companies (owner_account_id);
CREATE INDEX support_points_company_ix  ON app.support_points (company_id);
-- GiST parcial: a busca do app só considera pontos liberados.
CREATE INDEX support_points_location_live_gix ON app.support_points USING gist (location)
  WHERE status = 'liberado';
CREATE INDEX support_points_pending_ix  ON app.support_points (created_at) WHERE status = 'pendente';
CREATE INDEX support_point_staff_account_ix ON app.support_point_staff (account_id) WHERE active;
CREATE INDEX official_units_location_gix ON app.official_service_units USING gist (location) WHERE active;

-- Ocorrências e filhas
CREATE INDEX occurrences_public_id_hix   ON app.occurrences USING hash (public_id);
CREATE INDEX occurrences_account_ix      ON app.occurrences (account_id, created_at DESC);
-- Parcial: fila de ocorrências em andamento (a imensa maioria está encerrada).
CREATE INDEX occurrences_open_ix         ON app.occurrences (status, created_at)
  WHERE status IN ('aberta', 'reconhecida', 'em_atendimento');
CREATE INDEX occurrences_point_ix        ON app.occurrences (point_id) WHERE point_id IS NOT NULL;
CREATE INDEX occurrences_location_gix    ON app.occurrences USING gist (location);

CREATE INDEX recipients_point_ix         ON app.occurrence_recipients (point_id, occurrence_created_at DESC)
  WHERE recipient_type = 'ponto';
CREATE INDEX recipients_point_active_ix  ON app.occurrence_recipients (point_id)
  WHERE status IN ('pendente', 'notificada', 'reconhecida');
CREATE INDEX recipients_contact_ix       ON app.occurrence_recipients (contact_account_id)
  WHERE contact_account_id IS NOT NULL;

CREATE INDEX status_history_occ_ix       ON app.occurrence_status_history (occurrence_id, changed_at);
CREATE INDEX status_history_changed_bix  ON app.occurrence_status_history USING brin (changed_at);

CREATE INDEX locations_occ_time_ix       ON app.occurrence_locations (occurrence_id, recorded_at);
CREATE INDEX locations_recorded_bix      ON app.occurrence_locations USING brin (recorded_at);

CREATE INDEX push_deliveries_recipient_ix ON app.push_deliveries (recipient_id);
CREATE INDEX push_deliveries_created_bix  ON app.push_deliveries USING brin (created_at);

CREATE INDEX attachments_occ_ix          ON app.occurrence_attachments (occurrence_id, occurrence_created_at);
CREATE INDEX idempotency_created_ix      ON app.occurrence_idempotency (created_at);

-- HNSW (pgvector): m = vizinhos por nó; ef_construction = qualidade do grafo.
CREATE INDEX occurrence_embeddings_hnsw  ON app.occurrence_embeddings
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- Avaliações
CREATE INDEX point_reviews_point_ix      ON app.point_reviews (point_id, moderation_status);
CREATE INDEX point_reviews_moderation_ix ON app.point_reviews (safety_concern DESC, created_at)
  WHERE moderation_status IN ('pendente', 'sinalizada');
CREATE INDEX point_reviews_embedding_hnsw ON app.point_reviews
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- Auditoria
CREATE INDEX audit_logs_occurred_bix ON audit.audit_logs USING brin (occurred_at);
CREATE INDEX audit_logs_entity_ix    ON audit.audit_logs (entity_type, entity_id, occurred_at);
CREATE INDEX audit_logs_actor_ix     ON audit.audit_logs (actor_id, occurred_at);

-- Staging
CREATE INDEX official_units_clean_gix ON staging.official_units_clean USING gist (location);

-- -----------------------------------------------------------------------------
-- 5. Funções que dependem de tabelas
-- -----------------------------------------------------------------------------

-- 5.1 Consentimento atual por finalidade
CREATE VIEW app.v_current_consents
WITH (security_invoker = true) AS   -- respeita a RLS de user_consents
SELECT DISTINCT ON (uc.account_id, ct.purpose)
       uc.account_id, ct.purpose, ct.version, uc.granted, uc.decided_at
FROM app.user_consents uc
JOIN app.consent_terms ct ON ct.id = uc.term_id
ORDER BY uc.account_id, ct.purpose, uc.decided_at DESC;

-- 5.2 Horários: intervalos efetivos de um ponto numa data local.
-- Prioridade: exceção da data > feriado (se o ponto fecha em feriado) > horário regular.
CREATE FUNCTION app.point_effective_hours(p_point_id uuid, p_date date)
RETURNS TABLE (opens_at time, closes_at time, is_24h boolean)
LANGUAGE sql STABLE AS $$
  WITH exc AS (
    SELECT e.opens_at, e.closes_at, e.is_24h, e.is_closed
    FROM app.support_point_hour_exceptions e
    WHERE e.point_id = p_point_id AND e.exception_date = p_date
  ),
  feriado AS (
    SELECT 1
    FROM app.support_points sp
    JOIN app.holidays h ON h.holiday_date = p_date
    WHERE sp.id = p_point_id
      AND sp.closed_on_holidays
      AND (h.scope = 'nacional'
           OR (h.scope = 'estadual'  AND h.ibge_code = sp.ibge_city_code / 100000)
           OR (h.scope = 'municipal' AND h.ibge_code = sp.ibge_city_code))
  )
  SELECT exc.opens_at, exc.closes_at, exc.is_24h FROM exc WHERE NOT exc.is_closed
  UNION ALL
  SELECT h.opens_at, h.closes_at, h.is_24h
  FROM app.support_point_hours h
  WHERE h.point_id = p_point_id
    AND h.day_of_week = extract(dow FROM p_date)
    AND NOT EXISTS (SELECT 1 FROM exc)
    AND NOT EXISTS (SELECT 1 FROM feriado)
$$;

-- 5.3 "Aberto agora": considera o turno de ontem que passa da meia-noite.
CREATE FUNCTION app.is_point_open(p_point_id uuid, p_at timestamptz DEFAULT now())
RETURNS boolean
LANGUAGE sql STABLE AS $$
  WITH ref AS (
    SELECT (p_at AT TIME ZONE sp.timezone) AS lts
    FROM app.support_points sp WHERE sp.id = p_point_id
  )
  SELECT EXISTS (
    -- turnos de hoje
    SELECT 1 FROM ref, app.point_effective_hours(p_point_id, ref.lts::date) h
    WHERE h.is_24h
       OR (h.opens_at < h.closes_at AND ref.lts::time >= h.opens_at AND ref.lts::time < h.closes_at)
       OR (h.opens_at > h.closes_at AND ref.lts::time >= h.opens_at)
  ) OR EXISTS (
    -- madrugada: turno de ontem que atravessou a meia-noite
    SELECT 1 FROM ref, app.point_effective_hours(p_point_id, ref.lts::date - 1) h
    WHERE NOT h.is_24h AND h.opens_at > h.closes_at AND ref.lts::time < h.closes_at
  )
$$;
COMMENT ON FUNCTION app.is_point_open(uuid, timestamptz) IS
  'Aberto agora no fuso do ponto (America/Maceio). Trata 24h, turno após meia-noite, exceções e feriados.';

-- 5.4 Funções de apoio à RLS (SECURITY DEFINER para não recursar nas políticas)
CREATE FUNCTION app.is_staff_of_point(p_point_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.support_point_staff s
    WHERE s.point_id = p_point_id AND s.account_id = app.current_account_id() AND s.active)
$$;

CREATE FUNCTION app.owns_occurrence(p_id uuid, p_created_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.occurrences o
    WHERE o.id = p_id AND o.created_at = p_created_at AND o.account_id = app.current_account_id())
$$;

CREATE FUNCTION app.is_recipient_of(p_id uuid, p_created_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.occurrence_recipients r
    WHERE r.occurrence_id = p_id AND r.occurrence_created_at = p_created_at
      AND (r.contact_account_id = app.current_account_id() OR app.is_staff_of_point(r.point_id)))
$$;

-- 5.5 RBAC
CREATE FUNCTION sec.admin_has_permission(p_admin_id uuid, p_permission text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1
    FROM sec.admin_users a
    JOIN sec.admin_user_roles ur ON ur.admin_user_id = a.id
    JOIN sec.role_permissions rp ON rp.role_code = ur.role_code
    WHERE a.id = p_admin_id
      AND a.status = 'ativa'
      AND (ur.expires_at IS NULL OR ur.expires_at > now())
      AND rp.permission_code = p_permission)
$$;

-- 5.6 Visão agregada de avaliações para o ponto (k-anonimato: k >= 5)
CREATE VIEW app.v_point_review_summary
WITH (security_barrier = true) AS
SELECT r.point_id,
       count(*)                                    AS reviews,
       round(avg(r.rating)::numeric, 1)            AS avg_rating,
       round(avg(r.felt_safe::int)::numeric, 2)    AS pct_felt_safe,
       round(avg(r.felt_welcomed::int)::numeric, 2) AS pct_felt_welcomed
FROM app.point_reviews r
WHERE r.moderation_status = 'aprovada'
  AND app.is_staff_of_point(r.point_id)
GROUP BY r.point_id
HAVING count(*) >= 5;
COMMENT ON VIEW app.v_point_review_summary IS
  'O ponto vê só agregados, e só com 5+ avaliações aprovadas. Nunca quem avaliou nem quando.';

-- 5.7 Partições: criar mês, garantir meses futuros, desanexar expiradas
CREATE FUNCTION app.create_monthly_partition(p_parent regclass, p_month date)
RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_start  timestamptz := (date_trunc('month', p_month)::timestamp AT TIME ZONE 'UTC');
  v_end    timestamptz := ((date_trunc('month', p_month) + interval '1 month')::timestamp AT TIME ZONE 'UTC');
  v_schema text;
  v_table  text;
  v_name   text;
  v_block  boolean;
BEGIN
  SELECT n.nspname, c.relname INTO v_schema, v_table
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.oid = p_parent AND c.relkind = 'p';
  IF v_table IS NULL THEN
    RAISE EXCEPTION '% não é tabela particionada', p_parent;
  END IF;

  v_name := v_table || '_p' || to_char(p_month, 'YYYYMM');
  IF to_regclass(format('%I.%I', v_schema, v_name)) IS NOT NULL THEN
    RETURN NULL;  -- já existe
  END IF;

  -- Limites em UTC: o instante é o mesmo qualquer que seja o TimeZone da sessão.
  EXECUTE format('CREATE TABLE %I.%I PARTITION OF %s FOR VALUES FROM (%L) TO (%L)',
                 v_schema, v_name, p_parent, v_start, v_end);

  -- TRUNCATE direto na partição não dispara trigger da tabela mãe: replica o bloqueio.
  SELECT block_truncate INTO v_block FROM app.partition_policies WHERE parent_table = p_parent;
  IF coalesce(v_block, false) THEN
    EXECUTE format('CREATE TRIGGER block_truncate BEFORE TRUNCATE ON %I.%I
                    FOR EACH STATEMENT EXECUTE FUNCTION audit.tg_block_mutation()', v_schema, v_name);
  END IF;
  RETURN format('%I.%I', v_schema, v_name);
END $$;

-- Rodar diariamente (pg_cron ou job externo). Cria do mês atual até N meses à frente.
CREATE FUNCTION app.ensure_future_partitions(p_months_ahead int DEFAULT 3, p_months_back int DEFAULT 0)
RETURNS SETOF text
LANGUAGE plpgsql AS $$
DECLARE
  pol record;
  m   int;
  r   text;
BEGIN
  FOR pol IN SELECT parent_table FROM app.partition_policies ORDER BY archive_order DESC LOOP
    FOR m IN -p_months_back .. p_months_ahead LOOP
      r := app.create_monthly_partition(pol.parent_table,
                                        (date_trunc('month', now()) + make_interval(months => m))::date);
      IF r IS NOT NULL THEN RETURN NEXT r; END IF;
    END LOOP;
  END LOOP;
END $$;

-- Desanexa partições mais antigas que hot_months, na ordem segura (filhas antes).
-- 'drop'    -> apaga (trajeto, push, refresh tokens: sem valor depois do prazo).
-- 'archive' -> move para o schema archive (opcionalmente para tablespace barato),
--              remove as FKs da tabela desanexada e espera a exportação para Parquet.
CREATE FUNCTION app.detach_expired_partitions(p_now timestamptz DEFAULT now(),
                                              p_cold_tablespace name DEFAULT NULL)
RETURNS TABLE (parent text, partition_name text, action text)
LANGUAGE plpgsql AS $$
DECLARE
  pol     record;
  part    record;
  fk      record;
  v_limit date;
BEGIN
  FOR pol IN SELECT * FROM app.partition_policies ORDER BY archive_order LOOP
    v_limit := (date_trunc('month', p_now) - make_interval(months => pol.hot_months))::date;
    FOR part IN
      SELECT n.nspname AS sch, c.relname AS rel,
             to_date(substring(c.relname FROM '_p([0-9]{6})$'), 'YYYYMM') AS month
      FROM pg_inherits i
      JOIN pg_class c     ON c.oid = i.inhrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE i.inhparent = pol.parent_table
        AND c.relname ~ '_p[0-9]{6}$'
      ORDER BY 3
    LOOP
      CONTINUE WHEN part.month >= v_limit;

      EXECUTE format('ALTER TABLE %s DETACH PARTITION %I.%I', pol.parent_table, part.sch, part.rel);

      IF pol.on_expire = 'drop' THEN
        EXECUTE format('DROP TABLE %I.%I', part.sch, part.rel);
        parent := pol.parent_table::text; partition_name := part.rel; action := 'drop';
        RETURN NEXT;
        CONTINUE;
      END IF;

      -- FKs herdadas viram constraints próprias ao desanexar e impediriam
      -- desanexar a partição mãe correspondente. A tabela fria não precisa delas.
      -- conparentid = 0: só as FKs de topo (as derivadas somem junto).
      FOR fk IN SELECT conname FROM pg_constraint
                WHERE conrelid = format('%I.%I', part.sch, part.rel)::regclass
                  AND contype = 'f' AND conparentid = 0
      LOOP
        EXECUTE format('ALTER TABLE %I.%I DROP CONSTRAINT %I', part.sch, part.rel, fk.conname);
      END LOOP;

      EXECUTE format('ALTER TABLE %I.%I SET SCHEMA archive', part.sch, part.rel);
      IF p_cold_tablespace IS NOT NULL THEN
        EXECUTE format('ALTER TABLE archive.%I SET TABLESPACE %I', part.rel, p_cold_tablespace);
      END IF;
      parent := pol.parent_table::text; partition_name := 'archive.' || part.rel; action := 'archive';
      RETURN NEXT;
    END LOOP;
  END LOOP;
END $$;
COMMENT ON FUNCTION app.detach_expired_partitions(timestamptz, name) IS
  'Retenção. Rodar mensalmente com o papel dono. Antes de apagar as tabelas de archive, exportar para Parquet (queries.sql §6).';

-- 5.8 Auditoria: bloqueio de mutação e encadeamento por hash
CREATE FUNCTION audit.tg_block_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs é imutável: % não permitido', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END $$;

-- Opcional: liga com  ALTER DATABASE <db> SET audit.hash_chain = 'on';
-- Custo: a linha audit.chain_head fica travada até o COMMIT da transação que
-- inseriu o log. Isso serializa os escritores de auditoria. Gravar o log no fim da
-- transação mantém a janela curta.
CREATE FUNCTION audit.tg_hash_chain() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  h audit.chain_head%ROWTYPE;
BEGIN
  IF coalesce(current_setting('audit.hash_chain', true), 'off') <> 'on' THEN
    RETURN NEW;
  END IF;
  SELECT * INTO h FROM audit.chain_head WHERE singleton FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'audit.chain_head vazia: cadeia de hash não inicializada';
  END IF;
  NEW.chain_seq := h.last_seq + 1;
  NEW.prev_hash := h.last_hash;
  NEW.row_hash  := audit.compute_row_hash(NEW, h.last_hash);
  UPDATE audit.chain_head SET last_seq = NEW.chain_seq, last_hash = NEW.row_hash WHERE singleton;
  RETURN NEW;
END $$;

-- Forma canônica e independente do TimeZone da sessão (para verificação posterior).
CREATE FUNCTION audit.compute_row_hash(r audit.audit_logs, p_prev bytea) RETURNS bytea
LANGUAGE sql IMMUTABLE AS $$
  SELECT public.digest(
    p_prev || convert_to(concat_ws('|',
      r.chain_seq, r.id,
      to_char(r.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'),
      r.actor_type, r.actor_id, r.action, r.entity_type, r.entity_id, r.reason,
      r.details::text), 'UTF8'),
    'sha256')
$$;

-- Escrita padronizada de auditoria (única porta de entrada para ph_api/ph_backoffice).
CREATE FUNCTION audit.log(p_actor_type audit.actor_type, p_actor_id uuid, p_action text,
                          p_entity_type text, p_entity_id text, p_reason text DEFAULT NULL,
                          p_details jsonb DEFAULT '{}'::jsonb)
RETURNS uuid
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  INSERT INTO audit.audit_logs (actor_type, actor_id, action, entity_type, entity_id, reason, request_id, details)
  VALUES (p_actor_type, p_actor_id, p_action, p_entity_type, p_entity_id, p_reason,
          nullif(current_setting('app.request_id', true), '')::uuid, p_details)
  RETURNING id
$$;

-- 5.9 Leitura auditada de dado sensível (relato) -------------------------------
-- A API do backoffice desembrulha a DEK no KMS e passa a DEK (nunca a KEK) como
-- parâmetro. O log e a decifragem acontecem na mesma transação.
-- Atenção: se quem chama der ROLLBACK depois de ler, o log some junto. Por isso:
--   (1) ph_backoffice só chama em autocommit pela API;
--   (2) RAISE LOG grava uma segunda trilha no log do servidor, que não é transacional.
-- Configurar log_parameter_max_length = 0 para o papel, para a DEK não ir ao log.
CREATE FUNCTION sec.read_occurrence_report(p_occurrence_id uuid, p_created_at timestamptz,
                                           p_dek bytea, p_reason text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_admin  uuid := app.current_admin_id();
  v_enc    bytea;
  v_dek_id uuid;
BEGIN
  IF v_admin IS NULL OR NOT sec.admin_has_permission(v_admin, 'occurrences.read_sensitive') THEN
    RAISE EXCEPTION 'sem permissão para ler relato' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF char_length(coalesce(p_reason, '')) < 15 THEN
    RAISE EXCEPTION 'justificativa obrigatória (mínimo 15 caracteres)';
  END IF;

  SELECT o.report_enc, o.dek_id INTO v_enc, v_dek_id
  FROM app.occurrences o
  WHERE o.id = p_occurrence_id AND o.created_at = p_created_at;
  IF v_enc IS NULL THEN
    RAISE EXCEPTION 'ocorrência sem relato ou inexistente';
  END IF;

  PERFORM audit.log('admin', v_admin, 'occurrence.report_read', 'occurrence',
                    p_occurrence_id::text, p_reason, jsonb_build_object('dek_id', v_dek_id));
  RAISE LOG 'audit occurrence.report_read admin=% occurrence=%', v_admin, p_occurrence_id;

  RETURN convert_from(public.pgp_sym_decrypt_bytea(v_enc, encode(p_dek, 'hex')), 'UTF8');
END $$;

-- 5.10 Rotação de refresh token com detecção de reuso ---------------------------
-- Retorna 'ok', 'invalid', 'expired' ou 'reuse_detected'. Em reuso a família toda
-- e a sessão são revogadas; a função NÃO lança erro para que a API faça COMMIT
-- da revogação (um erro desfaria a revogação).
CREATE FUNCTION sec.rotate_refresh_token(p_token_hash bytea, p_new_refresh_hash bytea,
                                         p_new_access_hash bytea,
                                         p_access_ttl interval DEFAULT interval '15 minutes',
                                         p_refresh_ttl interval DEFAULT interval '30 days')
RETURNS TABLE (outcome text, session_id uuid, account_id uuid, new_refresh_id uuid)
LANGUAGE plpgsql AS $$
DECLARE
  r      sec.refresh_tokens%ROWTYPE;
  s      sec.user_sessions%ROWTYPE;
  v_new  uuid := uuidv7();
BEGIN
  SELECT * INTO r FROM sec.refresh_tokens t WHERE t.token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::uuid, NULL::uuid; RETURN;
  END IF;

  SELECT * INTO s FROM sec.user_sessions us
  WHERE us.id = r.session_id AND us.created_at = r.session_created_at FOR UPDATE;

  IF r.used_at IS NOT NULL OR r.revoked_at IS NOT NULL THEN
    UPDATE sec.refresh_tokens t SET revoked_at = now(), revoke_reason = 'reuse_detected'
    WHERE t.family_id = r.family_id AND t.session_created_at = r.session_created_at
      AND t.revoked_at IS NULL;
    UPDATE sec.user_sessions us SET revoked_at = now(), revoke_reason = 'refresh_reuse'
    WHERE us.id = s.id AND us.created_at = s.created_at AND us.revoked_at IS NULL;
    PERFORM audit.log('sistema', s.account_id, 'session.refresh_reuse', 'session', s.id::text,
                      NULL, jsonb_build_object('family_id', r.family_id));
    RETURN QUERY SELECT 'reuse_detected'::text, s.id, s.account_id, NULL::uuid; RETURN;
  END IF;

  IF r.expires_at <= now() OR s.revoked_at IS NOT NULL OR s.expires_at <= now() THEN
    RETURN QUERY SELECT 'expired'::text, s.id, s.account_id, NULL::uuid; RETURN;
  END IF;

  INSERT INTO sec.refresh_tokens (id, session_id, session_created_at, family_id, parent_id,
                                  token_hash, expires_at)
  VALUES (v_new, r.session_id, r.session_created_at, r.family_id, r.id,
          p_new_refresh_hash, least(now() + p_refresh_ttl, s.expires_at));

  UPDATE sec.refresh_tokens t SET used_at = now(), replaced_by = v_new
  WHERE t.id = r.id AND t.session_created_at = r.session_created_at;

  UPDATE sec.user_sessions us
  SET token_hash = p_new_access_hash,
      access_expires_at = least(now() + p_access_ttl, s.expires_at),
      last_seen_at = now()
  WHERE us.id = s.id AND us.created_at = s.created_at;

  RETURN QUERY SELECT 'ok'::text, s.id, s.account_id, v_new;
END $$;

-- 5.11 Anonimização LGPD --------------------------------------------------------
-- Ocorrências encerradas há mais de p_age: some o vínculo com a pessoa, o relato,
-- anexos, embeddings, trajeto e contatos. Fica o fato estatístico: tipo, urgência,
-- ponto, horários e localização arredondada (~1,1 km).
CREATE FUNCTION app.anonymize_closed_occurrences(p_age interval DEFAULT interval '12 months',
                                                 p_batch int DEFAULT 5000)
RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM set_config('app.lgpd_anonymizing', 'on', true);

  CREATE TEMP TABLE IF NOT EXISTS _anon (id uuid, created_at timestamptz) ON COMMIT DROP;
  TRUNCATE _anon;
  INSERT INTO _anon
  SELECT o.id, o.created_at
  FROM app.occurrences o
  WHERE o.anonymized_at IS NULL
    AND o.closed_at < now() - p_age
  ORDER BY o.created_at
  LIMIT p_batch;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count = 0 THEN RETURN 0; END IF;

  INSERT INTO app.storage_deletion_queue (storage_key)
  SELECT a.storage_key FROM app.occurrence_attachments a JOIN _anon x
    ON a.occurrence_id = x.id AND a.occurrence_created_at = x.created_at
  ON CONFLICT DO NOTHING;

  DELETE FROM app.occurrence_attachments a USING _anon x
   WHERE a.occurrence_id = x.id AND a.occurrence_created_at = x.created_at;
  DELETE FROM app.occurrence_embeddings e USING _anon x
   WHERE e.occurrence_id = x.id AND e.occurrence_created_at = x.created_at;
  DELETE FROM app.occurrence_locations l USING _anon x
   WHERE l.occurrence_id = x.id AND l.occurrence_created_at = x.created_at;
  DELETE FROM app.occurrence_idempotency i USING _anon x
   WHERE i.occurrence_id = x.id AND i.occurrence_created_at = x.created_at;
  -- Contatos de confiança: a linha some (o SLA analisado é o dos pontos).
  DELETE FROM app.occurrence_recipients r USING _anon x
   WHERE r.occurrence_id = x.id AND r.occurrence_created_at = x.created_at
     AND r.recipient_type = 'contato';
  UPDATE app.occurrence_recipients r
     SET outcome_note_enc = NULL, dek_id = NULL, acknowledged_by = NULL, closed_by = NULL
    FROM _anon x
   WHERE r.occurrence_id = x.id AND r.occurrence_created_at = x.created_at;
  UPDATE app.occurrence_status_history h
     SET actor_account_id = NULL, actor_admin_id = NULL
    FROM _anon x
   WHERE h.occurrence_id = x.id AND h.occurrence_created_at = x.created_at;

  UPDATE app.occurrences o
     SET account_id = NULL,
         report_enc = NULL,
         dek_id = NULL,
         location = ST_SnapToGrid(o.location::geometry, 0.01)::geography,
         location_accuracy_m = NULL,
         location_recorded_at = NULL,
         anonymized_at = now()
    FROM _anon x
   WHERE o.id = x.id AND o.created_at = x.created_at;

  PERFORM audit.log('sistema', NULL, 'lgpd.anonymize_occurrences', 'occurrence', NULL, NULL,
                    jsonb_build_object('count', v_count, 'age', p_age::text));
  RETURN v_count;
END $$;

-- Exclusão de conta a pedido da titular (LGPD art. 18 VI). Crypto-shredding: as
-- DEKs da conta são destruídas, então cópias em backup/PITR ficam ilegíveis.
CREATE FUNCTION app.erase_account(p_account_id uuid) RETURNS boolean
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM sec.accounts WHERE id = p_account_id AND status <> 'excluida') THEN
    RETURN false;
  END IF;
  PERFORM set_config('app.lgpd_anonymizing', 'on', true);

  -- Ocorrências da titular: anonimiza já (sem esperar 12 meses), encerrando as abertas.
  UPDATE app.occurrences o
     SET status = CASE WHEN o.status IN ('encerrada', 'cancelada') THEN o.status ELSE 'cancelada' END,
         closed_at = coalesce(o.closed_at, now()),
         account_id = NULL, report_enc = NULL, dek_id = NULL,
         location = ST_SnapToGrid(o.location::geometry, 0.01)::geography,
         location_accuracy_m = NULL, location_recorded_at = NULL,
         anonymized_at = now()
   WHERE o.account_id = p_account_id;

  DELETE FROM app.point_reviews  WHERE author_account_id = p_account_id;
  DELETE FROM app.trusted_contacts
   WHERE owner_account_id = p_account_id OR contact_account_id = p_account_id;
  DELETE FROM app.devices         WHERE account_id = p_account_id;
  DELETE FROM app.user_profiles   WHERE account_id = p_account_id;
  DELETE FROM sec.account_pii     WHERE account_id = p_account_id;
  DELETE FROM sec.legacy_credentials WHERE account_id = p_account_id;

  UPDATE sec.data_keys
     SET wrapped_dek = NULL, destroyed_at = now()
   WHERE scope_type = 'conta' AND scope_id = p_account_id AND destroyed_at IS NULL;

  UPDATE sec.accounts
     SET status = 'excluida', deleted_at = now(), cpf_bidx = NULL, password_hash = NULL
   WHERE id = p_account_id;

  PERFORM audit.log('sistema', p_account_id, 'lgpd.erase_account', 'account', p_account_id::text);
  RETURN true;
END $$;

-- -----------------------------------------------------------------------------
-- 6. Triggers
-- -----------------------------------------------------------------------------

-- updated_at em toda tabela (não partição) que tem a coluna.
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT n.nspname, c.relname
    FROM pg_attribute a
    JOIN pg_class c     ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE a.attname = 'updated_at' AND NOT a.attisdropped
      AND c.relkind IN ('r', 'p') AND NOT c.relispartition
      AND n.nspname IN ('app', 'sec')
  LOOP
    EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I.%I
                    FOR EACH ROW EXECUTE FUNCTION app.tg_set_updated_at()', t.nspname, t.relname);
  END LOOP;
END $$;

-- Auditoria imutável. Os triggers de linha são clonados para cada partição;
-- o de TRUNCATE é recriado por app.create_monthly_partition (block_truncate).
CREATE TRIGGER block_update_delete BEFORE UPDATE OR DELETE ON audit.audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit.tg_block_mutation();
CREATE TRIGGER block_truncate BEFORE TRUNCATE ON audit.audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION audit.tg_block_mutation();
CREATE TRIGGER hash_chain BEFORE INSERT ON audit.audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit.tg_hash_chain();

-- Histórico de status da ocorrência.
CREATE FUNCTION app.tg_occurrence_status_history() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO app.occurrence_status_history
      (occurrence_id, occurrence_created_at, from_status, to_status, actor_account_id, actor_admin_id)
    VALUES (NEW.id, NEW.created_at,
            CASE WHEN TG_OP = 'UPDATE' THEN OLD.status::text END, NEW.status::text,
            app.current_account_id(), app.current_admin_id());
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER status_history AFTER INSERT OR UPDATE OF status ON app.occurrences
  FOR EACH ROW EXECUTE FUNCTION app.tg_occurrence_status_history();

-- Mudança de status do destinatário: histórico + guarda de imutabilidade.
CREATE FUNCTION app.tg_recipient_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'encerrada'
     AND coalesce(current_setting('app.lgpd_anonymizing', true), 'off') <> 'on' THEN
    RAISE EXCEPTION 'destinatário já encerrado não pode mudar' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status = 'reconhecida' AND OLD.status IS DISTINCT FROM 'reconhecida' THEN
    NEW.acknowledged_at := coalesce(NEW.acknowledged_at, now());
    NEW.acknowledged_by := coalesce(NEW.acknowledged_by, app.current_account_id());
  END IF;
  IF NEW.status = 'encerrada' AND OLD.status IS DISTINCT FROM 'encerrada' THEN
    NEW.closed_at := now();                       -- hora do servidor, como no Firestore
    NEW.closed_by := coalesce(NEW.closed_by, app.current_account_id());
    NEW.acknowledged_at := coalesce(NEW.acknowledged_at, now());
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER recipient_guard BEFORE UPDATE ON app.occurrence_recipients
  FOR EACH ROW EXECUTE FUNCTION app.tg_recipient_guard();

CREATE FUNCTION app.tg_recipient_status_sync() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NULL;
  END IF;

  INSERT INTO app.occurrence_status_history
    (occurrence_id, occurrence_created_at, recipient_id, from_status, to_status, actor_account_id)
  VALUES (NEW.occurrence_id, NEW.occurrence_created_at, NEW.id, OLD.status::text, NEW.status::text,
          app.current_account_id());

  -- Primeira confirmação de qualquer destinatário: ocorrência vira "reconhecida".
  IF NEW.status = 'reconhecida' THEN
    UPDATE app.occurrences o SET status = 'reconhecida', status_changed_at = now()
     WHERE o.id = NEW.occurrence_id AND o.created_at = NEW.occurrence_created_at
       AND o.status = 'aberta';
  -- Todos os destinatários resolvidos e ao menos um encerrado: ocorrência encerrada.
  ELSIF NEW.status IN ('encerrada', 'falhou') THEN
    UPDATE app.occurrences o SET status = 'encerrada', closed_at = now(), status_changed_at = now()
     WHERE o.id = NEW.occurrence_id AND o.created_at = NEW.occurrence_created_at
       AND o.status IN ('aberta', 'reconhecida', 'em_atendimento')
       AND NOT EXISTS (SELECT 1 FROM app.occurrence_recipients r
                       WHERE r.occurrence_id = o.id AND r.occurrence_created_at = o.created_at
                         AND r.status NOT IN ('encerrada', 'falhou'))
       AND EXISTS (SELECT 1 FROM app.occurrence_recipients r
                   WHERE r.occurrence_id = o.id AND r.occurrence_created_at = o.created_at
                     AND r.status = 'encerrada');
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER recipient_status_sync AFTER UPDATE OF status ON app.occurrence_recipients
  FOR EACH ROW EXECUTE FUNCTION app.tg_recipient_status_sync();

-- Avaliação só para ponto liberado (regra que já existia no Firestore).
CREATE FUNCTION app.tg_review_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app.support_points WHERE id = NEW.point_id AND status = 'liberado') THEN
    RAISE EXCEPTION 'só é possível avaliar ponto liberado' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER review_guard BEFORE INSERT OR UPDATE OF point_id ON app.point_reviews
  FOR EACH ROW EXECUTE FUNCTION app.tg_review_guard();

-- -----------------------------------------------------------------------------
-- 7. Partições iniciais
-- -----------------------------------------------------------------------------
INSERT INTO app.partition_policies (parent_table, hot_months, on_expire, archive_order, block_truncate) VALUES
  ('app.push_deliveries',           3, 'drop',    10, false),
  ('app.occurrence_locations',      2, 'drop',    10, false),
  ('app.occurrence_status_history', 13, 'archive', 10, false),
  ('app.occurrence_recipients',     13, 'archive', 20, false),
  ('app.occurrences',               13, 'archive', 30, false),
  ('sec.refresh_tokens',            7, 'drop',    10, false),
  ('sec.user_sessions',             7, 'archive', 20, false),
  ('audit.audit_logs',              12, 'archive', 10, true);

-- Partição DEFAULT: rede de segurança para um pedido de ajuda nunca falhar por
-- falta de partição. Deve ficar vazia; monitorar (queries.sql §6).
CREATE TABLE app.occurrences_default               PARTITION OF app.occurrences DEFAULT;
CREATE TABLE app.occurrence_recipients_default     PARTITION OF app.occurrence_recipients DEFAULT;
CREATE TABLE app.occurrence_status_history_default PARTITION OF app.occurrence_status_history DEFAULT;
CREATE TABLE app.occurrence_locations_default      PARTITION OF app.occurrence_locations DEFAULT;
CREATE TABLE app.push_deliveries_default           PARTITION OF app.push_deliveries DEFAULT;
CREATE TABLE sec.user_sessions_default             PARTITION OF sec.user_sessions DEFAULT;
CREATE TABLE sec.refresh_tokens_default            PARTITION OF sec.refresh_tokens DEFAULT;
CREATE TABLE audit.audit_logs_default              PARTITION OF audit.audit_logs DEFAULT;
CREATE TRIGGER block_truncate BEFORE TRUNCATE ON audit.audit_logs_default
  FOR EACH STATEMENT EXECUTE FUNCTION audit.tg_block_mutation();

-- Mês anterior, atual e 3 meses à frente.
SELECT count(*) AS partitions_created FROM app.ensure_future_partitions(3, 1);

-- -----------------------------------------------------------------------------
-- 8. Row Level Security (exemplos)
-- -----------------------------------------------------------------------------
-- A API (papel ph_api) faz SET LOCAL app.account_id em cada transação.
-- Toda tabela com dado de pessoa ou de ocorrência que ph_api lê tem RLS.
-- RLS vale para consultas pela tabela mãe. Partições não recebem GRANT, então
-- ph_api não consegue contorná-la consultando uma partição direto.

ALTER TABLE sec.account_pii            ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.user_profiles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.privacy_preferences    ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.devices                ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.trusted_contacts       ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.partner_companies      ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.support_points         ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.occurrences            ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.occurrence_recipients  ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.occurrence_locations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.point_reviews          ENABLE ROW LEVEL SECURITY;

-- Dados da própria pessoa
CREATE POLICY own_pii      ON sec.account_pii         TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());
CREATE POLICY own_profile  ON app.user_profiles       TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());
CREATE POLICY own_privacy  ON app.privacy_preferences TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());
CREATE POLICY own_devices  ON app.devices             TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());

-- Contatos de confiança: os dois lados veem e podem desfazer.
CREATE POLICY contacts_both_sides ON app.trusted_contacts FOR SELECT TO ph_api
  USING (owner_account_id = app.current_account_id() OR contact_account_id = app.current_account_id());
CREATE POLICY contacts_delete ON app.trusted_contacts FOR DELETE TO ph_api
  USING (owner_account_id = app.current_account_id() OR contact_account_id = app.current_account_id());
CREATE POLICY contacts_insert ON app.trusted_contacts FOR INSERT TO ph_api
  WITH CHECK (contact_account_id = app.current_account_id() OR owner_account_id = app.current_account_id());

-- Empresa: só a dona (backoffice tem política própria).
CREATE POLICY company_owner ON app.partner_companies TO ph_api
  USING (owner_account_id = app.current_account_id())
  WITH CHECK (owner_account_id = app.current_account_id() AND verification_status = 'pendente');
CREATE POLICY company_backoffice ON app.partner_companies TO ph_backoffice USING (true) WITH CHECK (true);

-- Ponto: público quando liberado; a equipe vê o seu; backoffice vê todos.
CREATE POLICY points_public_read ON app.support_points FOR SELECT TO ph_api
  USING (status = 'liberado' OR app.is_staff_of_point(id));
CREATE POLICY points_staff_update ON app.support_points FOR UPDATE TO ph_api
  USING (app.is_staff_of_point(id) AND status = 'pendente')
  WITH CHECK (app.is_staff_of_point(id) AND status = 'pendente');
CREATE POLICY points_backoffice ON app.support_points TO ph_backoffice USING (true) WITH CHECK (true);

-- Ocorrência: a autora; os destinatários (ponto via equipe, contato). Backoffice
-- vê metadados (o relato está cifrado e só abre por sec.read_occurrence_report).
CREATE POLICY occ_owner ON app.occurrences TO ph_api
  USING (account_id = app.current_account_id())
  WITH CHECK (account_id = app.current_account_id());
CREATE POLICY occ_recipient_read ON app.occurrences FOR SELECT TO ph_api
  USING (app.is_recipient_of(id, created_at));
CREATE POLICY occ_backoffice_read ON app.occurrences FOR SELECT TO ph_backoffice USING (true);

CREATE POLICY rcpt_read ON app.occurrence_recipients FOR SELECT TO ph_api
  USING (contact_account_id = app.current_account_id()
         OR app.is_staff_of_point(point_id)
         OR app.owns_occurrence(occurrence_id, occurrence_created_at));
CREATE POLICY rcpt_insert_by_owner ON app.occurrence_recipients FOR INSERT TO ph_api
  WITH CHECK (app.owns_occurrence(occurrence_id, occurrence_created_at));
CREATE POLICY rcpt_update_by_recipient ON app.occurrence_recipients FOR UPDATE TO ph_api
  USING (contact_account_id = app.current_account_id() OR app.is_staff_of_point(point_id))
  WITH CHECK (contact_account_id = app.current_account_id() OR app.is_staff_of_point(point_id));
CREATE POLICY rcpt_backoffice_read ON app.occurrence_recipients FOR SELECT TO ph_backoffice USING (true);

-- Trajeto: autora e destinatários leem; só a API (papel dono das funções) grava.
CREATE POLICY loc_read ON app.occurrence_locations FOR SELECT TO ph_api
  USING (app.owns_occurrence(occurrence_id, occurrence_created_at)
         OR app.is_recipient_of(occurrence_id, occurrence_created_at));
CREATE POLICY loc_insert_owner ON app.occurrence_locations FOR INSERT TO ph_api
  WITH CHECK (app.owns_occurrence(occurrence_id, occurrence_created_at));

-- Histórico e anexos: mesma regra de leitura da ocorrência.
ALTER TABLE app.occurrence_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.occurrence_attachments    ENABLE ROW LEVEL SECURITY;
CREATE POLICY hist_read ON app.occurrence_status_history FOR SELECT TO ph_api
  USING (app.owns_occurrence(occurrence_id, occurrence_created_at)
         OR app.is_recipient_of(occurrence_id, occurrence_created_at));
CREATE POLICY hist_backoffice_read ON app.occurrence_status_history FOR SELECT TO ph_backoffice USING (true);
CREATE POLICY att_read ON app.occurrence_attachments FOR SELECT TO ph_api
  USING (app.owns_occurrence(occurrence_id, occurrence_created_at)
         OR app.is_recipient_of(occurrence_id, occurrence_created_at));
CREATE POLICY att_insert_owner ON app.occurrence_attachments FOR INSERT TO ph_api
  WITH CHECK (app.owns_occurrence(occurrence_id, occurrence_created_at));

-- Tabelas "da própria conta".
ALTER TABLE app.occurrence_idempotency ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.user_consents          ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.last_known_locations   ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_idem     ON app.occurrence_idempotency TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());
CREATE POLICY own_consents ON app.user_consents          TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());
CREATE POLICY own_lastloc  ON app.last_known_locations   TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());

-- Horários e tipos de acolhimento: leitura pública; escrita só pela equipe do ponto.
ALTER TABLE app.support_point_hours           ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.support_point_hour_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.support_point_types           ENABLE ROW LEVEL SECURITY;
CREATE POLICY hours_read  ON app.support_point_hours FOR SELECT TO ph_api USING (true);
CREATE POLICY hours_write ON app.support_point_hours TO ph_api
  USING (app.is_staff_of_point(point_id)) WITH CHECK (app.is_staff_of_point(point_id));
CREATE POLICY exc_read    ON app.support_point_hour_exceptions FOR SELECT TO ph_api USING (true);
CREATE POLICY exc_write   ON app.support_point_hour_exceptions TO ph_api
  USING (app.is_staff_of_point(point_id)) WITH CHECK (app.is_staff_of_point(point_id));
CREATE POLICY types_read  ON app.support_point_types FOR SELECT TO ph_api USING (true);
CREATE POLICY types_write ON app.support_point_types TO ph_api
  USING (app.is_staff_of_point(point_id)) WITH CHECK (app.is_staff_of_point(point_id));

-- Avaliação: só a autora lê e edita a sua. Ponto vê só agregados (view).
CREATE POLICY review_author ON app.point_reviews TO ph_api
  USING (author_account_id = app.current_account_id())
  WITH CHECK (author_account_id = app.current_account_id() AND moderation_status = 'pendente');
CREATE POLICY review_moderation ON app.point_reviews TO ph_backoffice USING (true) WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- 9. Permissões
-- -----------------------------------------------------------------------------
REVOKE ALL ON SCHEMA app, sec, audit, staging, archive FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA app, sec, audit FROM PUBLIC;

GRANT USAGE ON SCHEMA app, sec, audit TO ph_api, ph_backoffice;
GRANT USAGE ON SCHEMA staging TO ph_etl;
GRANT USAGE ON SCHEMA app TO ph_etl, ph_dw_export;

-- API do app
GRANT SELECT, INSERT, UPDATE ON sec.accounts, sec.account_pii, sec.legacy_credentials TO ph_api;
GRANT DELETE ON sec.legacy_credentials TO ph_api;
GRANT SELECT, INSERT, UPDATE ON sec.user_sessions, sec.refresh_tokens TO ph_api;
GRANT SELECT ON sec.data_keys TO ph_api;
GRANT INSERT ON sec.data_keys TO ph_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  app.user_profiles, app.privacy_preferences, app.trusted_contacts, app.contact_invites,
  app.devices, app.point_reviews, app.support_point_hours, app.support_point_hour_exceptions,
  app.support_point_types, app.last_known_locations
  TO ph_api;
GRANT SELECT, INSERT ON app.user_consents, app.occurrence_idempotency, app.occurrence_locations,
  app.occurrence_attachments TO ph_api;
-- Embeddings e registro de push: a API só grava; ninguém do app lê.
GRANT INSERT ON app.occurrence_embeddings, app.push_deliveries TO ph_api;
GRANT SELECT, INSERT, UPDATE ON app.partner_companies, app.support_points, app.support_point_staff TO ph_api;
GRANT SELECT, INSERT ON app.occurrences, app.occurrence_recipients TO ph_api;
-- Colunas que a autora (cancelar) e quem atende (andamento/desfecho) podem mudar.
GRANT UPDATE (status, status_changed_at, closed_at) ON app.occurrences TO ph_api;
GRANT UPDATE (status, notified_at, outcome_type, outcome_note_enc, dek_id) ON app.occurrence_recipients TO ph_api;
GRANT SELECT ON app.consent_terms, app.support_types, app.holidays, app.official_service_units,
  app.v_current_consents, app.v_point_review_summary, app.occurrence_status_history TO ph_api;
GRANT EXECUTE ON FUNCTION app.current_account_id(), app.is_point_open(uuid, timestamptz),
  app.point_effective_hours(uuid, date), app.is_staff_of_point(uuid),
  app.owns_occurrence(uuid, timestamptz), app.is_recipient_of(uuid, timestamptz),
  app.new_public_id(), sec.rotate_refresh_token(bytea, bytea, bytea, interval, interval),
  audit.log(audit.actor_type, uuid, text, text, text, text, jsonb)
  TO ph_api;

-- Backoffice: leitura ampla de metadados, nunca colunas cifradas de relato direto.
GRANT SELECT (id, created_at, public_id, point_id, kind, category, urgency, status,
              status_changed_at, closed_at, anonymized_at) ON app.occurrences TO ph_backoffice;
GRANT SELECT ON app.occurrence_recipients, app.occurrence_status_history TO ph_backoffice;
GRANT SELECT, UPDATE ON app.partner_companies, app.support_points, app.point_reviews TO ph_backoffice;
GRANT SELECT ON sec.admin_users, sec.roles, sec.permissions, sec.role_permissions,
  sec.admin_user_roles TO ph_backoffice;
GRANT SELECT ON audit.audit_logs TO ph_backoffice;   -- filtrado pela API a quem tem audit.read
GRANT EXECUTE ON FUNCTION app.current_admin_id(), sec.admin_has_permission(uuid, text),
  sec.read_occurrence_report(uuid, timestamptz, bytea, text),
  audit.log(audit.actor_type, uuid, text, text, text, text, jsonb) TO ph_backoffice;

-- ETL: escreve no staging e publica só em official_service_units.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA staging TO ph_etl;
GRANT SELECT, INSERT, UPDATE ON app.official_service_units TO ph_etl;
GRANT SELECT ON app.partner_companies TO ph_etl;

-- Exportação para o DW: só colunas não identificáveis (ver README §7).
GRANT SELECT (id, created_at, point_id, kind, category, urgency, status, status_changed_at,
              closed_at, location) ON app.occurrences TO ph_dw_export;
GRANT SELECT (occurrence_id, occurrence_created_at, recipient_type, point_id, status,
              notified_at, acknowledged_at, closed_at, outcome_type)
  ON app.occurrence_recipients TO ph_dw_export;
GRANT SELECT (id, company_id, ibge_city_code, address_district, status, location, created_at)
  ON app.support_points TO ph_dw_export;

-- audit_logs: ninguém além do dono recebe UPDATE/DELETE/TRUNCATE.
REVOKE UPDATE, DELETE, TRUNCATE ON audit.audit_logs FROM PUBLIC, ph_api, ph_backoffice, ph_etl, ph_dw_export;

-- -----------------------------------------------------------------------------
-- 10. Dados de referência
-- -----------------------------------------------------------------------------
INSERT INTO app.support_types (code, label, description) VALUES
  ('acolhimento_imediato', 'Acolhimento imediato', 'Recebe a mulher na hora, em local reservado.'),
  ('espaco_seguro_espera', 'Espaço seguro de espera', 'Pode aguardar com segurança até chegar ajuda.'),
  ('escuta_qualificada',   'Escuta qualificada', 'Equipe treinada para ouvir sem julgamento.'),
  ('apoio_contato',        'Apoio para contatar família ou rede', 'Empresta telefone ou ajuda a ligar.'),
  ('orientacao_rede',      'Orientação sobre a rede de proteção', 'Indica DEAM, CRAM, Defensoria, saúde.'),
  ('acessivel_pcd',        'Acessível', 'Acesso para pessoas com deficiência.');

INSERT INTO sec.roles (code, description) VALUES
  ('admin_plataforma',    'Gestão geral da plataforma'),
  ('analista_parcerias',  'Verifica empresas e aprova pontos'),
  ('moderadora',          'Modera avaliações'),
  ('dpo',                 'Encarregada de dados (LGPD)'),
  ('auditora',            'Lê a trilha de auditoria');

INSERT INTO sec.permissions (code, description) VALUES
  ('points.approve',              'Aprovar ou bloquear pontos'),
  ('companies.verify',            'Verificar CNPJ e empresa'),
  ('reviews.moderate',            'Moderar avaliações'),
  ('occurrences.read_sensitive',  'Ler relato decifrado (sempre auditado)'),
  ('audit.read',                  'Ler audit_logs'),
  ('lgpd.execute',                'Executar exclusão/anonimização a pedido da titular'),
  ('admins.manage',               'Gerenciar administradoras e papéis');

INSERT INTO sec.role_permissions (role_code, permission_code) VALUES
  ('admin_plataforma', 'points.approve'),
  ('admin_plataforma', 'companies.verify'),
  ('admin_plataforma', 'admins.manage'),
  ('analista_parcerias', 'points.approve'),
  ('analista_parcerias', 'companies.verify'),
  ('moderadora', 'reviews.moderate'),
  ('dpo', 'occurrences.read_sensitive'),
  ('dpo', 'lgpd.execute'),
  ('dpo', 'audit.read'),
  ('auditora', 'audit.read');

-- Termo vigente no app hoje (consentVersion = '2026-12'). Hash ilustrativo.
INSERT INTO app.consent_terms (purpose, version, document_url, document_sha256, published_at) VALUES
  ('termos_uso',           '2026-12', 'https://pontohelo.example/termos/2026-12',
   public.digest('termos_uso 2026-12', 'sha256'), '2026-12-01'),
  ('politica_privacidade', '2026-12', 'https://pontohelo.example/privacidade/2026-12',
   public.digest('politica_privacidade 2026-12', 'sha256'), '2026-12-01'),
  ('localizacao_alerta',   '2026-12', 'https://pontohelo.example/privacidade/2026-12#localizacao',
   public.digest('localizacao_alerta 2026-12', 'sha256'), '2026-12-01');

-- Exemplos. O calendário completo vem do ETL (ver README §7).
INSERT INTO app.holidays (holiday_date, scope, ibge_code, name) VALUES
  ('2026-12-25', 'nacional',  NULL,    'Natal'),
  ('2027-01-01', 'nacional',  NULL,    'Confraternização Universal'),
  ('2027-09-16', 'estadual',  27,      'Emancipação Política de Alagoas'),
  ('2027-08-27', 'municipal', 2704302, 'Nossa Senhora dos Prazeres (padroeira de Maceió)');

COMMIT;
