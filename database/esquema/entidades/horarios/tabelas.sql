-- Horários, exceções e feriados: tabelas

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
