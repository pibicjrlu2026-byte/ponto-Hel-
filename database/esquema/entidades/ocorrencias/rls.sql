-- Ocorrências (pedidos de ajuda): row level security

ALTER TABLE app.occurrences            ENABLE ROW LEVEL SECURITY;

ALTER TABLE app.occurrence_recipients  ENABLE ROW LEVEL SECURITY;

ALTER TABLE app.occurrence_locations   ENABLE ROW LEVEL SECURITY;

-- Ocorrência: a autora; os destinatários (ponto via equipe, contato). Backoffice
-- vê metadados (o relato está cifrado e só abre por sec.read_occurrence_report).
CREATE POLICY occ_owner ON app.occurrences TO ph_api
  USING (account_id = app.current_account_id())
  WITH CHECK (account_id = app.current_account_id());

CREATE POLICY occ_recipient_read ON app.occurrences FOR SELECT TO ph_api
  USING (app.is_recipient_of(id, created_at));

CREATE POLICY occ_backoffice_read ON app.occurrences FOR SELECT TO ph_backoffice USING (true);

CREATE POLICY rcpt_read ON app.occurrence_recipients FOR SELECT TO ph_api
  USING (contact_account_id = app.current_account_id()
         OR app.is_staff_of_point(point_id)
         OR app.owns_occurrence(occurrence_id, occurrence_created_at));

CREATE POLICY rcpt_insert_by_owner ON app.occurrence_recipients FOR INSERT TO ph_api
  WITH CHECK (app.owns_occurrence(occurrence_id, occurrence_created_at));

CREATE POLICY rcpt_update_by_recipient ON app.occurrence_recipients FOR UPDATE TO ph_api
  USING (contact_account_id = app.current_account_id() OR app.is_staff_of_point(point_id))
  WITH CHECK (contact_account_id = app.current_account_id() OR app.is_staff_of_point(point_id));

CREATE POLICY rcpt_backoffice_read ON app.occurrence_recipients FOR SELECT TO ph_backoffice USING (true);

-- Trajeto: autora e destinatários leem; só a API (papel dono das funções) grava.
CREATE POLICY loc_read ON app.occurrence_locations FOR SELECT TO ph_api
  USING (app.owns_occurrence(occurrence_id, occurrence_created_at)
         OR app.is_recipient_of(occurrence_id, occurrence_created_at));

CREATE POLICY loc_insert_owner ON app.occurrence_locations FOR INSERT TO ph_api
  WITH CHECK (app.owns_occurrence(occurrence_id, occurrence_created_at));

-- Histórico e anexos: mesma regra de leitura da ocorrência.
ALTER TABLE app.occurrence_status_history ENABLE ROW LEVEL SECURITY;

ALTER TABLE app.occurrence_attachments    ENABLE ROW LEVEL SECURITY;

CREATE POLICY hist_read ON app.occurrence_status_history FOR SELECT TO ph_api
  USING (app.owns_occurrence(occurrence_id, occurrence_created_at)
         OR app.is_recipient_of(occurrence_id, occurrence_created_at));

CREATE POLICY hist_backoffice_read ON app.occurrence_status_history FOR SELECT TO ph_backoffice USING (true);

CREATE POLICY att_read ON app.occurrence_attachments FOR SELECT TO ph_api
  USING (app.owns_occurrence(occurrence_id, occurrence_created_at)
         OR app.is_recipient_of(occurrence_id, occurrence_created_at));

CREATE POLICY att_insert_owner ON app.occurrence_attachments FOR INSERT TO ph_api
  WITH CHECK (app.owns_occurrence(occurrence_id, occurrence_created_at));

-- Tabelas "da própria conta".
ALTER TABLE app.occurrence_idempotency ENABLE ROW LEVEL SECURITY;

ALTER TABLE app.last_known_locations   ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_idem     ON app.occurrence_idempotency TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());

CREATE POLICY own_lastloc  ON app.last_known_locations   TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());
