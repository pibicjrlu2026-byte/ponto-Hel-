-- Ocorrências (pedidos de ajuda): índices

-- Ocorrências e filhas
CREATE INDEX occurrences_public_id_hix   ON app.occurrences USING hash (public_id);

CREATE INDEX occurrences_account_ix      ON app.occurrences (account_id, created_at DESC);

-- Parcial: fila de ocorrências em andamento (a imensa maioria está encerrada).
CREATE INDEX occurrences_open_ix         ON app.occurrences (status, created_at)
  WHERE status IN ('aberta', 'reconhecida', 'em_atendimento');

CREATE INDEX occurrences_point_ix        ON app.occurrences (point_id) WHERE point_id IS NOT NULL;

CREATE INDEX occurrences_location_gix    ON app.occurrences USING gist (location);

CREATE INDEX recipients_point_ix         ON app.occurrence_recipients (point_id, occurrence_created_at DESC)
  WHERE recipient_type = 'ponto';

CREATE INDEX recipients_point_active_ix  ON app.occurrence_recipients (point_id)
  WHERE status IN ('pendente', 'notificada', 'reconhecida');

CREATE INDEX recipients_contact_ix       ON app.occurrence_recipients (contact_account_id)
  WHERE contact_account_id IS NOT NULL;

CREATE INDEX status_history_occ_ix       ON app.occurrence_status_history (occurrence_id, changed_at);

CREATE INDEX status_history_changed_bix  ON app.occurrence_status_history USING brin (changed_at);

CREATE INDEX locations_occ_time_ix       ON app.occurrence_locations (occurrence_id, recorded_at);

CREATE INDEX locations_recorded_bix      ON app.occurrence_locations USING brin (recorded_at);

CREATE INDEX push_deliveries_recipient_ix ON app.push_deliveries (recipient_id);

CREATE INDEX push_deliveries_created_bix  ON app.push_deliveries USING brin (created_at);

CREATE INDEX attachments_occ_ix          ON app.occurrence_attachments (occurrence_id, occurrence_created_at);

CREATE INDEX idempotency_created_ix      ON app.occurrence_idempotency (created_at);

-- HNSW (pgvector): m = vizinhos por nó; ef_construction = qualidade do grafo.
CREATE INDEX occurrence_embeddings_hnsw  ON app.occurrence_embeddings
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
