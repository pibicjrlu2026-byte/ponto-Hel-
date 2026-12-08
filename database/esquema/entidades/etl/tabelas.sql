-- Staging do ETL: tabelas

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
