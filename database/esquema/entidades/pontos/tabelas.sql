-- Empresas parceiras e pontos de apoio: tabelas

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
