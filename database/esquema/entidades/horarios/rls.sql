-- Horários, exceções e feriados: row level security

-- Horários e tipos de acolhimento: leitura pública; escrita só pela equipe do ponto.
ALTER TABLE app.support_point_hours           ENABLE ROW LEVEL SECURITY;

ALTER TABLE app.support_point_hour_exceptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY hours_read  ON app.support_point_hours FOR SELECT TO ph_api USING (true);

CREATE POLICY hours_write ON app.support_point_hours TO ph_api
  USING (app.is_staff_of_point(point_id) OR EXISTS (
    SELECT 1 FROM app.support_points p
    WHERE p.id = point_id AND p.owner_account_id = app.current_account_id()))
  WITH CHECK (app.is_staff_of_point(point_id) OR EXISTS (
    SELECT 1 FROM app.support_points p
    WHERE p.id = point_id AND p.owner_account_id = app.current_account_id()));

CREATE POLICY exc_read    ON app.support_point_hour_exceptions FOR SELECT TO ph_api USING (true);

CREATE POLICY exc_write   ON app.support_point_hour_exceptions TO ph_api
  USING (app.is_staff_of_point(point_id) OR EXISTS (
    SELECT 1 FROM app.support_points p
    WHERE p.id = point_id AND p.owner_account_id = app.current_account_id()))
  WITH CHECK (app.is_staff_of_point(point_id) OR EXISTS (
    SELECT 1 FROM app.support_points p
    WHERE p.id = point_id AND p.owner_account_id = app.current_account_id()));
