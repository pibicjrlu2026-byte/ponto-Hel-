-- Auditoria: permissões

GRANT SELECT ON audit.audit_logs TO ph_backoffice;   -- filtrado pela API a quem tem audit.read

-- audit_logs: ninguém além do dono recebe UPDATE/DELETE/TRUNCATE.
REVOKE UPDATE, DELETE, TRUNCATE ON audit.audit_logs FROM PUBLIC, ph_api, ph_backoffice, ph_etl, ph_dw_export;
