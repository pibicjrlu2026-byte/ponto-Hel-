-- Empresas parceiras e pontos de apoio: row level security

ALTER TABLE app.partner_companies      ENABLE ROW LEVEL SECURITY;

ALTER TABLE app.support_points         ENABLE ROW LEVEL SECURITY;

-- Empresa: só a dona (backoffice tem política própria).
CREATE POLICY company_owner ON app.partner_companies TO ph_api
  USING (owner_account_id = app.current_account_id())
  WITH CHECK (owner_account_id = app.current_account_id() AND verification_status = 'pendente');

CREATE POLICY company_backoffice ON app.partner_companies TO ph_backoffice USING (true) WITH CHECK (true);

-- Ponto: público quando liberado e com formação válida; a equipe vê o seu; backoffice vê todos.
CREATE POLICY points_public_read ON app.support_points FOR SELECT TO ph_api
  USING ((status = 'liberado' AND (SELECT visible_on_map FROM app.point_training_status(id)))
         OR app.is_staff_of_point(id));

CREATE POLICY points_staff_update ON app.support_points FOR UPDATE TO ph_api
  USING (app.is_staff_of_point(id) AND status = 'pendente')
  WITH CHECK (app.is_staff_of_point(id) AND status = 'pendente');

CREATE POLICY points_backoffice ON app.support_points TO ph_backoffice USING (true) WITH CHECK (true);

ALTER TABLE app.support_point_types           ENABLE ROW LEVEL SECURITY;

CREATE POLICY types_read  ON app.support_point_types FOR SELECT TO ph_api USING (true);

CREATE POLICY types_write ON app.support_point_types TO ph_api
  USING (app.is_staff_of_point(point_id)) WITH CHECK (app.is_staff_of_point(point_id));
