-- Aparelhos e tokens de push: row level security

ALTER TABLE app.devices                ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_devices  ON app.devices             TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());
