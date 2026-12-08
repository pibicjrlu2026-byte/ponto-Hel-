-- Formação básica dos pontos de apoio: índices

CREATE INDEX training_events_point_idx ON app.training_events (point_id, occurred_at DESC);
CREATE INDEX training_events_type_idx  ON app.training_events (event_type, occurred_at DESC);
CREATE INDEX point_trainings_latest_idx ON app.support_point_trainings (point_id, version DESC);
