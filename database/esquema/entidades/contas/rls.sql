-- Contas, perfil e consentimento: row level security

-- A API (papel ph_api) faz SET LOCAL app.account_id em cada transação.
-- Toda tabela com dado de pessoa ou de ocorrência que ph_api lê tem RLS.
-- RLS vale para consultas pela tabela mãe. Partições não recebem GRANT, então
-- ph_api não consegue contorná-la consultando uma partição direto.

ALTER TABLE sec.account_pii            ENABLE ROW LEVEL SECURITY;

ALTER TABLE app.user_profiles          ENABLE ROW LEVEL SECURITY;

ALTER TABLE app.privacy_preferences    ENABLE ROW LEVEL SECURITY;

-- Dados da própria pessoa
CREATE POLICY own_pii      ON sec.account_pii         TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());

CREATE POLICY own_profile  ON app.user_profiles       TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());

CREATE POLICY own_privacy  ON app.privacy_preferences TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());

ALTER TABLE app.user_consents          ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_consents ON app.user_consents          TO ph_api
  USING (account_id = app.current_account_id()) WITH CHECK (account_id = app.current_account_id());
