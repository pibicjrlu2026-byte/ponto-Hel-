-- Backoffice e RBAC: tabelas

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
