-- Avaliações dos pontos: tabelas

CREATE TABLE app.point_reviews (
  id                 uuid PRIMARY KEY DEFAULT uuidv7(),
  point_id           uuid NOT NULL REFERENCES app.support_points (id) ON DELETE CASCADE,
  author_account_id  uuid NOT NULL,
  author_type        app.account_type NOT NULL DEFAULT 'usuaria' CHECK (author_type = 'usuaria'),
  rating             smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment_enc        bytea,                          -- até 500 caracteres antes de cifrar
  dek_id             uuid REFERENCES sec.data_keys (id),
  felt_safe          boolean,                        -- "me senti segura"
  felt_welcomed      boolean,                        -- "fui bem acolhida"
  safety_concern     boolean NOT NULL DEFAULT false, -- relato de risco no ponto: prioridade na moderação
  moderation_status  app.moderation_status NOT NULL DEFAULT 'pendente',
  moderated_by       uuid REFERENCES sec.admin_users (id),
  moderated_at       timestamptz,
  embedding          vector(768),
  embedding_model    text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (author_account_id, author_type) REFERENCES sec.accounts (id, account_type) ON DELETE CASCADE,
  UNIQUE (point_id, author_account_id),
  CHECK (comment_enc IS NULL OR dek_id IS NOT NULL),
  CHECK ((embedding IS NULL) = (embedding_model IS NULL)),
  -- aprovada/rejeitada exigem quem moderou e quando
  CHECK (moderation_status IN ('pendente', 'sinalizada')
         OR (moderated_at IS NOT NULL AND moderated_by IS NOT NULL))
);

COMMENT ON TABLE app.point_reviews IS
  'Uma avaliação por usuária e ponto. Não é pública; o ponto só vê agregados com k >= 5 (view app.v_point_review_summary).';
