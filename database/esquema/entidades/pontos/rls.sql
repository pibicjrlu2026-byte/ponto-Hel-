-- Pontos de acolhimento: row level security

ALTER TABLE app.support_points ENABLE ROW LEVEL SECURITY;

-- A tabela integral nunca é pública: o mapa recebe somente app.v_points_on_map.
CREATE POLICY establishment_owner_read ON app.support_points FOR SELECT TO ph_api
  USING (owner_account_id = app.current_account_id() OR app.is_staff_of_point(id));

CREATE POLICY establishment_etl_read ON app.support_points FOR SELECT TO ph_etl
  USING (cnpj IS NOT NULL);

CREATE POLICY establishment_owner_insert ON app.support_points FOR INSERT TO ph_api
  WITH CHECK (owner_account_id = app.current_account_id()
              AND owner_account_type = 'parceira'
              AND status = 'pendente');

CREATE POLICY establishment_owner_update ON app.support_points FOR UPDATE TO ph_api
  USING (owner_account_id = app.current_account_id() AND status IN ('pendente', 'liberado', 'bloqueado'))
  WITH CHECK (owner_account_id = app.current_account_id() AND status IN ('pendente', 'liberado', 'bloqueado'));

CREATE POLICY points_staff_update ON app.support_points FOR UPDATE TO ph_api
  USING (app.is_staff_of_point(id) AND status = 'pendente')
  WITH CHECK (app.is_staff_of_point(id) AND status = 'pendente');

CREATE POLICY points_backoffice ON app.support_points TO ph_backoffice USING (true) WITH CHECK (true);

ALTER TABLE app.support_point_types           ENABLE ROW LEVEL SECURITY;

CREATE POLICY types_read  ON app.support_point_types FOR SELECT TO ph_api USING (true);

CREATE POLICY types_write ON app.support_point_types TO ph_api
  USING (app.is_staff_of_point(point_id)) WITH CHECK (app.is_staff_of_point(point_id));
