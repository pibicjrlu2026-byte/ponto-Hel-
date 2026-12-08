-- Formação básica dos pontos de apoio: permissões

GRANT SELECT (version, title, content, content_sha256, pass_percent, grace_days, published_at)
  ON app.training_protocol_versions TO ph_api;
GRANT SELECT, INSERT ON app.training_protocol_versions TO ph_backoffice;
GRANT SELECT ON app.support_point_trainings TO ph_api;
GRANT SELECT, INSERT ON app.training_events TO ph_api;
GRANT SELECT ON app.v_points_on_map TO ph_api, ph_dw_export;
GRANT SELECT ON app.support_point_trainings TO ph_backoffice;
GRANT SELECT, INSERT ON app.training_events TO ph_backoffice;
GRANT EXECUTE ON FUNCTION app.current_training_version(), app.point_training_status(uuid, timestamptz)
  TO ph_api, ph_backoffice;
GRANT EXECUTE ON FUNCTION app.submit_training(uuid, integer, jsonb, text) TO ph_api;
GRANT SELECT ON app.training_protocol_versions, app.support_point_trainings, app.training_events TO ph_dw_export;
