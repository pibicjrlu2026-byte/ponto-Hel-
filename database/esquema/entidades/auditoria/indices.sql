-- Auditoria: índices

-- Auditoria
CREATE INDEX audit_logs_occurred_bix ON audit.audit_logs USING brin (occurred_at);

CREATE INDEX audit_logs_entity_ix    ON audit.audit_logs (entity_type, entity_id, occurred_at);

CREATE INDEX audit_logs_actor_ix     ON audit.audit_logs (actor_id, occurred_at);
