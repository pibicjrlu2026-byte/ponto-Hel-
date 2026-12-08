-- Ocorrências (pedidos de ajuda): funções

CREATE FUNCTION app.owns_occurrence(p_id uuid, p_created_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.occurrences o
    WHERE o.id = p_id AND o.created_at = p_created_at AND o.account_id = app.current_account_id())
$$;

CREATE FUNCTION app.is_recipient_of(p_id uuid, p_created_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.occurrence_recipients r
    WHERE r.occurrence_id = p_id AND r.occurrence_created_at = p_created_at
      AND (r.contact_account_id = app.current_account_id() OR app.is_staff_of_point(r.point_id)))
$$;

-- A API do backoffice desembrulha a DEK no KMS e passa a DEK (nunca a KEK) como
-- parâmetro. O log e a decifragem acontecem na mesma transação.
-- Atenção: se quem chama der ROLLBACK depois de ler, o log some junto. Por isso:
--   (1) ph_backoffice só chama em autocommit pela API;
--   (2) RAISE LOG grava uma segunda trilha no log do servidor, que não é transacional.
-- Configurar log_parameter_max_length = 0 para o papel, para a DEK não ir ao log.
CREATE FUNCTION sec.read_occurrence_report(p_occurrence_id uuid, p_created_at timestamptz,
                                           p_dek bytea, p_reason text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  v_admin  uuid := app.current_admin_id();
  v_enc    bytea;
  v_dek_id uuid;
BEGIN
  IF v_admin IS NULL OR NOT sec.admin_has_permission(v_admin, 'occurrences.read_sensitive') THEN
    RAISE EXCEPTION 'sem permissão para ler relato' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF char_length(coalesce(p_reason, '')) < 15 THEN
    RAISE EXCEPTION 'justificativa obrigatória (mínimo 15 caracteres)';
  END IF;

  SELECT o.report_enc, o.dek_id INTO v_enc, v_dek_id
  FROM app.occurrences o
  WHERE o.id = p_occurrence_id AND o.created_at = p_created_at;
  IF v_enc IS NULL THEN
    RAISE EXCEPTION 'ocorrência sem relato ou inexistente';
  END IF;

  PERFORM audit.log('admin', v_admin, 'occurrence.report_read', 'occurrence',
                    p_occurrence_id::text, p_reason, jsonb_build_object('dek_id', v_dek_id));
  RAISE LOG 'audit occurrence.report_read admin=% occurrence=%', v_admin, p_occurrence_id;

  RETURN convert_from(public.pgp_sym_decrypt_bytea(v_enc, encode(p_dek, 'hex')), 'UTF8');
END $$;

-- Ocorrências encerradas há mais de p_age: some o vínculo com a pessoa, o relato,
-- anexos, embeddings, trajeto e contatos. Fica o fato estatístico: tipo, urgência,
-- ponto, horários e localização arredondada (~1,1 km).
CREATE FUNCTION app.anonymize_closed_occurrences(p_age interval DEFAULT interval '12 months',
                                                 p_batch int DEFAULT 5000)
RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  v_count integer;
BEGIN
  PERFORM set_config('app.lgpd_anonymizing', 'on', true);

  CREATE TEMP TABLE IF NOT EXISTS _anon (id uuid, created_at timestamptz) ON COMMIT DROP;
  TRUNCATE _anon;
  INSERT INTO _anon
  SELECT o.id, o.created_at
  FROM app.occurrences o
  WHERE o.anonymized_at IS NULL
    AND o.closed_at < now() - p_age
  ORDER BY o.created_at
  LIMIT p_batch;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count = 0 THEN RETURN 0; END IF;

  INSERT INTO app.storage_deletion_queue (storage_key)
  SELECT a.storage_key FROM app.occurrence_attachments a JOIN _anon x
    ON a.occurrence_id = x.id AND a.occurrence_created_at = x.created_at
  ON CONFLICT DO NOTHING;

  DELETE FROM app.occurrence_attachments a USING _anon x
   WHERE a.occurrence_id = x.id AND a.occurrence_created_at = x.created_at;
  DELETE FROM app.occurrence_embeddings e USING _anon x
   WHERE e.occurrence_id = x.id AND e.occurrence_created_at = x.created_at;
  DELETE FROM app.occurrence_locations l USING _anon x
   WHERE l.occurrence_id = x.id AND l.occurrence_created_at = x.created_at;
  DELETE FROM app.occurrence_idempotency i USING _anon x
   WHERE i.occurrence_id = x.id AND i.occurrence_created_at = x.created_at;
  -- Contatos de confiança: a linha some (o SLA analisado é o dos pontos).
  DELETE FROM app.occurrence_recipients r USING _anon x
   WHERE r.occurrence_id = x.id AND r.occurrence_created_at = x.created_at
     AND r.recipient_type = 'contato';
  UPDATE app.occurrence_recipients r
     SET outcome_note_enc = NULL, dek_id = NULL, acknowledged_by = NULL, closed_by = NULL
    FROM _anon x
   WHERE r.occurrence_id = x.id AND r.occurrence_created_at = x.created_at;
  UPDATE app.occurrence_status_history h
     SET actor_account_id = NULL, actor_admin_id = NULL
    FROM _anon x
   WHERE h.occurrence_id = x.id AND h.occurrence_created_at = x.created_at;

  UPDATE app.occurrences o
     SET account_id = NULL,
         report_enc = NULL,
         dek_id = NULL,
         location = ST_SnapToGrid(o.location::geometry, 0.01)::geography,
         location_accuracy_m = NULL,
         location_recorded_at = NULL,
         anonymized_at = now()
    FROM _anon x
   WHERE o.id = x.id AND o.created_at = x.created_at;

  PERFORM audit.log('sistema', NULL, 'lgpd.anonymize_occurrences', 'occurrence', NULL, NULL,
                    jsonb_build_object('count', v_count, 'age', p_age::text));
  RETURN v_count;
END $$;
