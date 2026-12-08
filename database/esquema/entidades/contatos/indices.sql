-- Contatos de confiança e convites: índices

-- Regras gerais (ver README §4):
--  * B-Tree: padrão para igualdade + intervalo + ordenação, e obrigatório para UNIQUE.
--  * HASH: só igualdade, em chave larga e aleatória sem UNIQUE (tokens, protocolo).
--  * GiST: GEOGRAPHY (ST_DWithin e KNN com <->).
--  * HNSW: vetores (distância de cosseno).
--  * BRIN: colunas de tempo em tabelas append-only (índice minúsculo).
--  * Índices em tabela particionada são criados em cada partição automaticamente.

-- Contas, convites, aparelhos
CREATE INDEX contact_invites_code_hash_hix ON app.contact_invites USING hash (code_hash);

CREATE INDEX contact_invites_pending_ix    ON app.contact_invites (from_account_id)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE INDEX trusted_contacts_contact_ix   ON app.trusted_contacts (contact_account_id)
  WHERE contact_account_id IS NOT NULL;
