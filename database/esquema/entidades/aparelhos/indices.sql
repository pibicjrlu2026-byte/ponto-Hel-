-- Aparelhos e tokens de push: índices

CREATE INDEX devices_account_active_ix     ON app.devices (account_id) WHERE revoked_at IS NULL;
