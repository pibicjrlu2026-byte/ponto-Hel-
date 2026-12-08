-- Sessões e refresh tokens: índices

-- Sessões e tokens: busca só por igualdade do hash -> HASH (sem UNIQUE: colisão
-- de SHA-256 de 256 bits aleatórios é desprezível).
CREATE INDEX user_sessions_token_hash_hix   ON sec.user_sessions USING hash (token_hash);

CREATE INDEX user_sessions_account_active_ix ON sec.user_sessions (account_id, created_at DESC)
  WHERE revoked_at IS NULL;

CREATE INDEX refresh_tokens_token_hash_hix  ON sec.refresh_tokens USING hash (token_hash);

CREATE INDEX refresh_tokens_family_ix       ON sec.refresh_tokens (family_id);
