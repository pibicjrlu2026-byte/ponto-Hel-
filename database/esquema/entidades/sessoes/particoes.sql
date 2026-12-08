-- Sessões e refresh tokens: partições

CREATE TABLE sec.user_sessions_default             PARTITION OF sec.user_sessions DEFAULT;

CREATE TABLE sec.refresh_tokens_default            PARTITION OF sec.refresh_tokens DEFAULT;
