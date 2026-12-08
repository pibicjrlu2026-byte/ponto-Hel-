-- Avaliações dos pontos: gatilhos

CREATE TRIGGER review_guard BEFORE INSERT OR UPDATE OF point_id ON app.point_reviews
  FOR EACH ROW EXECUTE FUNCTION app.tg_review_guard();
