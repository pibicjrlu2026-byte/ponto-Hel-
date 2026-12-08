-- Empresas parceiras e pontos de apoio: índices

-- Parceiros e pontos
CREATE INDEX partner_companies_owner_ix ON app.partner_companies (owner_account_id);

CREATE INDEX support_points_company_ix  ON app.support_points (company_id);

-- GiST parcial: a busca do app só considera pontos liberados.
CREATE INDEX support_points_location_live_gix ON app.support_points USING gist (location)
  WHERE status = 'liberado';

CREATE INDEX support_points_pending_ix  ON app.support_points (created_at) WHERE status = 'pendente';

CREATE INDEX support_point_staff_account_ix ON app.support_point_staff (account_id) WHERE active;
