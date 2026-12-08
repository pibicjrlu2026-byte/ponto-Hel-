-- Serviços públicos da rede: tabelas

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
