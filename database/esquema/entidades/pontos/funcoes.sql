-- Empresas parceiras e pontos de apoio: funções

CREATE FUNCTION app.is_staff_of_point(p_point_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.support_point_staff s
    WHERE s.point_id = p_point_id AND s.account_id = app.current_account_id() AND s.active)
$$;
