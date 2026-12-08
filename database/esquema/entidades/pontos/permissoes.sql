-- Empresas parceiras e pontos de apoio: permissões

GRANT SELECT, INSERT, UPDATE ON app.partner_companies, app.support_points, app.support_point_staff TO ph_api;

GRANT SELECT, UPDATE ON app.partner_companies, app.support_points, app.point_reviews TO ph_backoffice;

GRANT SELECT ON app.partner_companies TO ph_etl;

GRANT SELECT (id, company_id, ibge_city_code, address_district, status, location, created_at)
  ON app.support_points TO ph_dw_export;
