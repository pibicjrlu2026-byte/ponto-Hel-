-- Contas, perfil e consentimento: índices

CREATE INDEX user_consents_account_ix      ON app.user_consents (account_id, term_id, decided_at DESC);
