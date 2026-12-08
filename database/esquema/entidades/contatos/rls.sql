-- Contatos de confiança e convites: row level security

ALTER TABLE app.trusted_contacts       ENABLE ROW LEVEL SECURITY;

-- Contatos de confiança: os dois lados veem e podem desfazer.
CREATE POLICY contacts_both_sides ON app.trusted_contacts FOR SELECT TO ph_api
  USING (owner_account_id = app.current_account_id() OR contact_account_id = app.current_account_id());

CREATE POLICY contacts_delete ON app.trusted_contacts FOR DELETE TO ph_api
  USING (owner_account_id = app.current_account_id() OR contact_account_id = app.current_account_id());

CREATE POLICY contacts_insert ON app.trusted_contacts FOR INSERT TO ph_api
  WITH CHECK (contact_account_id = app.current_account_id() OR owner_account_id = app.current_account_id());
