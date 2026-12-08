-- Formação básica dos pontos de apoio: gatilhos

CREATE TRIGGER training_events_no_update BEFORE UPDATE OR DELETE ON app.training_events
  FOR EACH ROW EXECUTE FUNCTION app.tg_training_events_append_only();
CREATE TRIGGER training_events_no_truncate BEFORE TRUNCATE ON app.training_events
  FOR EACH STATEMENT EXECUTE FUNCTION app.tg_training_events_append_only();

CREATE TRIGGER training_versions_no_update BEFORE UPDATE OR DELETE ON app.training_protocol_versions
  FOR EACH ROW EXECUTE FUNCTION app.tg_training_events_append_only();

CREATE TRIGGER log_point_created AFTER INSERT ON app.support_points
  FOR EACH ROW EXECUTE FUNCTION app.tg_log_point_created();
CREATE TRIGGER log_training_completed AFTER INSERT ON app.support_point_trainings
  FOR EACH ROW EXECUTE FUNCTION app.tg_log_training_completed();
CREATE TRIGGER log_version_published AFTER INSERT ON app.training_protocol_versions
  FOR EACH ROW EXECUTE FUNCTION app.tg_log_version_published();
