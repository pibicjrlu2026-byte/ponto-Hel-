-- Manutenção de partições: partições

INSERT INTO app.partition_policies (parent_table, hot_months, on_expire, archive_order, block_truncate) VALUES
  ('app.push_deliveries',           3, 'drop',    10, false),
  ('app.occurrence_locations',      2, 'drop',    10, false),
  ('app.occurrence_status_history', 13, 'archive', 10, false),
  ('app.occurrence_recipients',     13, 'archive', 20, false),
  ('app.occurrences',               13, 'archive', 30, false),
  ('sec.refresh_tokens',            7, 'drop',    10, false),
  ('sec.user_sessions',             7, 'archive', 20, false),
  ('audit.audit_logs',              12, 'archive', 10, true);

-- Mês anterior, atual e 3 meses à frente.
SELECT count(*) AS partitions_created FROM app.ensure_future_partitions(3, 1);
