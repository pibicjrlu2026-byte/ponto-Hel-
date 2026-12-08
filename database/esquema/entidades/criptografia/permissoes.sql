-- Chaves de dados (envelope encryption): permissões

GRANT SELECT ON sec.data_keys TO ph_api;

GRANT INSERT ON sec.data_keys TO ph_api;
