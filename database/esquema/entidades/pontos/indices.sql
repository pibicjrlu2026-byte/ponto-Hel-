-- Pontos de acolhimento: índices

CREATE INDEX support_points_owner_ix ON app.support_points (owner_account_id);
CREATE UNIQUE INDEX support_points_cnpj_uq ON app.support_points (cnpj) WHERE cnpj IS NOT NULL;

-- GiST parcial: a busca do app só considera pontos liberados.
CREATE INDEX support_points_location_live_gix ON app.support_points USING gist (location)
  WHERE status = 'liberado' AND location IS NOT NULL;

CREATE INDEX support_points_pending_ix ON app.support_points (created_at)
  WHERE status = 'pendente' AND submitted_at IS NOT NULL;

CREATE INDEX support_point_staff_account_ix ON app.support_point_staff (account_id) WHERE active;
