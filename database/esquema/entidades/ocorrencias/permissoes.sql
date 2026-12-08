-- Ocorrências (pedidos de ajuda): permissões

-- Embeddings e registro de push: a API só grava; ninguém do app lê.
GRANT INSERT ON app.occurrence_embeddings, app.push_deliveries TO ph_api;

GRANT SELECT, INSERT ON app.occurrences, app.occurrence_recipients TO ph_api;

-- Colunas que a autora (cancelar) e quem atende (andamento/desfecho) podem mudar.
GRANT UPDATE (status, status_changed_at, closed_at) ON app.occurrences TO ph_api;

GRANT UPDATE (status, notified_at, outcome_type, outcome_note_enc, dek_id) ON app.occurrence_recipients TO ph_api;

-- Backoffice: leitura ampla de metadados, nunca colunas cifradas de relato direto.
GRANT SELECT (id, created_at, public_id, point_id, kind, category, urgency, status,
              status_changed_at, closed_at, anonymized_at) ON app.occurrences TO ph_backoffice;

GRANT SELECT ON app.occurrence_recipients, app.occurrence_status_history TO ph_backoffice;

-- Exportação para o DW: só colunas não identificáveis (ver README §7).
GRANT SELECT (id, created_at, point_id, kind, category, urgency, status, status_changed_at,
              closed_at, location) ON app.occurrences TO ph_dw_export;

GRANT SELECT (occurrence_id, occurrence_created_at, recipient_type, point_id, status,
              notified_at, acknowledged_at, closed_at, outcome_type)
  ON app.occurrence_recipients TO ph_dw_export;
