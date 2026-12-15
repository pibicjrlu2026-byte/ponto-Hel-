-- Ponto de acolhimento: dados da empresa e do local no mesmo registro

CREATE TABLE app.support_points (
  id                   uuid PRIMARY KEY DEFAULT uuidv7(),
  public_id            text NOT NULL UNIQUE DEFAULT lower(encode(public.gen_random_bytes(6), 'hex'))
                       CHECK (public_id ~ '^[0-9a-z]{8,16}$'),
  owner_account_id     uuid NOT NULL,
  owner_account_type   app.account_type NOT NULL DEFAULT 'parceira' CHECK (owner_account_type = 'parceira'),
  cnpj                 app.cnpj,
  legal_name           text CHECK (legal_name IS NULL OR char_length(legal_name) BETWEEN 2 AND 150),
  trade_name           text CHECK (trade_name IS NULL OR char_length(trade_name) <= 80),
  verification_status  app.verification_status NOT NULL DEFAULT 'pendente',
  receita_situacao     text CHECK (receita_situacao IS NULL OR char_length(receita_situacao) <= 30),
  verified_at          timestamptz,
  verified_by          uuid REFERENCES sec.admin_users (id),
  name                 text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  activity             text CHECK (activity IS NULL OR char_length(activity) <= 80),
  address_street       text CHECK (address_street IS NULL OR char_length(address_street) BETWEEN 2 AND 120),
  address_number       text CHECK (address_number IS NULL OR char_length(address_number) <= 10),
  address_complement   text CHECK (address_complement IS NULL OR char_length(address_complement) <= 60),
  address_district     text CHECK (address_district IS NULL OR char_length(address_district) BETWEEN 2 AND 60),
  address_city         text NOT NULL DEFAULT 'Maceió',
  address_state        char(2) NOT NULL DEFAULT 'AL' CHECK (address_state ~ '^[A-Z]{2}$'),
  address_postal_code  app.cep,
  ibge_city_code       integer NOT NULL DEFAULT 2704302,
  location             GEOGRAPHY(Point, 4326),
  phone                app.phone_e164,
  employee_count_range text CHECK (employee_count_range IS NULL OR employee_count_range IN ('1', '2a5', '6mais')),
  capacity             smallint CHECK (capacity > 0),
  status               app.point_status NOT NULL DEFAULT 'pendente',
  submitted_at         timestamptz,
  closed_on_holidays   boolean NOT NULL DEFAULT false,
  timezone             text NOT NULL DEFAULT 'America/Maceio',
  approved_at          timestamptz,
  approved_by          uuid REFERENCES sec.admin_users (id),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (owner_account_id, owner_account_type) REFERENCES sec.accounts (id, account_type),
  CHECK (verification_status <> 'verificada' OR (verified_at IS NOT NULL AND verified_by IS NOT NULL)),
  CHECK (status <> 'liberado' OR (approved_at IS NOT NULL AND submitted_at IS NOT NULL AND location IS NOT NULL))
);

COMMENT ON TABLE app.support_points IS
  'Registro único da empresa e de seu ponto de acolhimento: identidade empresarial, CNPJ privado e dados do local. A API publica apenas uma projeção sem campos privados.';

COMMENT ON COLUMN app.support_points.cnpj IS
  'Documento privado do estabelecimento. Nunca aparece na view pública app.v_points_on_map.';

COMMENT ON COLUMN app.support_points.legal_name IS
  'Razão social. Para MEI a Receita costuma incluir nome e CPF do titular: o ETL remove o CPF antes de gravar.';

COMMENT ON COLUMN app.support_points.location IS
  'GEOGRAPHY(Point,4326): distâncias em metros sobre o esferoide. NULL enquanto o cadastro ainda não foi enviado.';

COMMENT ON COLUMN app.support_points.submitted_at IS
  'NULL para cadastro incompleto; preenchido quando os dados do ponto físico são enviados para validação.';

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
