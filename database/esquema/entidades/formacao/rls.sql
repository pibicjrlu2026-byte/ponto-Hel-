-- Formação básica dos pontos de apoio: row level security

ALTER TABLE app.training_protocol_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.support_point_trainings    ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.training_events            ENABLE ROW LEVEL SECURITY;

-- O conteúdo é público para a API; o gabarito fica fora do GRANT de coluna.
CREATE POLICY training_versions_read ON app.training_protocol_versions FOR SELECT TO ph_api USING (true);
CREATE POLICY training_versions_backoffice ON app.training_protocol_versions TO ph_backoffice
  USING (true) WITH CHECK (published_by = app.current_admin_id());

-- Conclusão só por app.submit_training(), que corrige no banco.
CREATE POLICY point_trainings_staff ON app.support_point_trainings FOR SELECT TO ph_api
  USING (app.is_staff_of_point(point_id));
CREATE POLICY point_trainings_backoffice ON app.support_point_trainings FOR SELECT TO ph_backoffice USING (true);

CREATE POLICY training_events_staff_read ON app.training_events FOR SELECT TO ph_api
  USING (app.is_staff_of_point(point_id));
CREATE POLICY training_events_staff_insert ON app.training_events FOR INSERT TO ph_api
  WITH CHECK (app.is_staff_of_point(point_id)
              AND event_type IN ('inicio', 'modulo_concluido', 'reprovada', 'notificada', 'vencida'));
CREATE POLICY training_events_backoffice ON app.training_events TO ph_backoffice
  USING (true) WITH CHECK (event_type IN ('notificada', 'vencida'));
