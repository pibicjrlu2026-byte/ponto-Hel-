-- Ocorrências (pedidos de ajuda): partições

-- Partição DEFAULT: rede de segurança para um pedido de ajuda nunca falhar por
-- falta de partição. Deve ficar vazia; monitorar (consultas.sql §6).
CREATE TABLE app.occurrences_default               PARTITION OF app.occurrences DEFAULT;

CREATE TABLE app.occurrence_recipients_default     PARTITION OF app.occurrence_recipients DEFAULT;

CREATE TABLE app.occurrence_status_history_default PARTITION OF app.occurrence_status_history DEFAULT;

CREATE TABLE app.occurrence_locations_default      PARTITION OF app.occurrence_locations DEFAULT;

CREATE TABLE app.push_deliveries_default           PARTITION OF app.push_deliveries DEFAULT;
