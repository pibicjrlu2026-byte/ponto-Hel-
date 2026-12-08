-- Avaliações dos pontos: índices

-- Avaliações
CREATE INDEX point_reviews_point_ix      ON app.point_reviews (point_id, moderation_status);

CREATE INDEX point_reviews_moderation_ix ON app.point_reviews (safety_concern DESC, created_at)
  WHERE moderation_status IN ('pendente', 'sinalizada');

CREATE INDEX point_reviews_embedding_hnsw ON app.point_reviews
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
