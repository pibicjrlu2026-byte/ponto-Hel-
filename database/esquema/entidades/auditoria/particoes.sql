-- Auditoria: partições

CREATE TABLE audit.audit_logs_default              PARTITION OF audit.audit_logs DEFAULT;

CREATE TRIGGER block_truncate BEFORE TRUNCATE ON audit.audit_logs_default
  FOR EACH STATEMENT EXECUTE FUNCTION audit.tg_block_mutation();
