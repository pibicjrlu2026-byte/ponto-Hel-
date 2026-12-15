-- Pontos de acolhimento: permissões

GRANT SELECT, INSERT ON app.support_points TO ph_api;
GRANT UPDATE (name, activity, address_street, address_number, address_complement, address_district,
              address_city, address_state, address_postal_code, phone, employee_count_range)
  ON app.support_points TO ph_api;
GRANT SELECT, INSERT, UPDATE ON app.support_point_staff TO ph_api;

GRANT SELECT, UPDATE ON app.support_points, app.point_reviews TO ph_backoffice;

GRANT SELECT (id, cnpj, legal_name, verification_status, receita_situacao)
  ON app.support_points TO ph_etl;

GRANT SELECT (id, owner_account_id, ibge_city_code, address_district, status, location, created_at)
  ON app.support_points TO ph_dw_export;
