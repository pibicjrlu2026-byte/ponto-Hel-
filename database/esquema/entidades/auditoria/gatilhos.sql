-- Auditoria: gatilhos

-- Auditoria imutável. Os triggers de linha são clonados para cada partição;
-- o de TRUNCATE é recriado por app.create_monthly_partition (block_truncate).
CREATE TRIGGER block_update_delete BEFORE UPDATE OR DELETE ON audit.audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit.tg_block_mutation();

CREATE TRIGGER block_truncate BEFORE TRUNCATE ON audit.audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION audit.tg_block_mutation();

CREATE TRIGGER hash_chain BEFORE INSERT ON audit.audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit.tg_hash_chain();
