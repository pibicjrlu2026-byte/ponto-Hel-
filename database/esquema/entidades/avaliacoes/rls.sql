-- Avaliações dos pontos: row level security

ALTER TABLE app.point_reviews          ENABLE ROW LEVEL SECURITY;

-- Avaliação: só a autora lê e edita a sua. Ponto vê só agregados (view).
CREATE POLICY review_author ON app.point_reviews TO ph_api
  USING (author_account_id = app.current_account_id())
  WITH CHECK (author_account_id = app.current_account_id() AND moderation_status = 'pendente');

CREATE POLICY review_moderation ON app.point_reviews TO ph_backoffice USING (true) WITH CHECK (true);
