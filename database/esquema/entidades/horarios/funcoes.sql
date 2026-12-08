-- Horários, exceções e feriados: funções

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
