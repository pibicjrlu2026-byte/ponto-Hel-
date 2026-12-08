-- Auditoria: funções

CREATE FUNCTION audit.tg_block_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs é imutável: % não permitido', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END $$;

-- Opcional: liga com  ALTER DATABASE <db> SET audit.hash_chain = 'on';
-- Custo: a linha audit.chain_head fica travada até o COMMIT da transação que
-- inseriu o log. Isso serializa os escritores de auditoria. Gravar o log no fim da
-- transação mantém a janela curta.
CREATE FUNCTION audit.tg_hash_chain() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  h audit.chain_head%ROWTYPE;
BEGIN
  IF coalesce(current_setting('audit.hash_chain', true), 'off') <> 'on' THEN
    RETURN NEW;
  END IF;
  SELECT * INTO h FROM audit.chain_head WHERE singleton FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'audit.chain_head vazia: cadeia de hash não inicializada';
  END IF;
  NEW.chain_seq := h.last_seq + 1;
  NEW.prev_hash := h.last_hash;
  NEW.row_hash  := audit.compute_row_hash(NEW, h.last_hash);
  UPDATE audit.chain_head SET last_seq = NEW.chain_seq, last_hash = NEW.row_hash WHERE singleton;
  RETURN NEW;
END $$;

-- Forma canônica e independente do TimeZone da sessão (para verificação posterior).
CREATE FUNCTION audit.compute_row_hash(r audit.audit_logs, p_prev bytea) RETURNS bytea
LANGUAGE sql IMMUTABLE AS $$
  SELECT public.digest(
    p_prev || convert_to(concat_ws('|',
      r.chain_seq, r.id,
      to_char(r.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'),
      r.actor_type, r.actor_id, r.action, r.entity_type, r.entity_id, r.reason,
      r.details::text), 'UTF8'),
    'sha256')
$$;

-- Escrita padronizada de auditoria (única porta de entrada para ph_api/ph_backoffice).
CREATE FUNCTION audit.log(p_actor_type audit.actor_type, p_actor_id uuid, p_action text,
                          p_entity_type text, p_entity_id text, p_reason text DEFAULT NULL,
                          p_details jsonb DEFAULT '{}'::jsonb)
RETURNS uuid
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  INSERT INTO audit.audit_logs (actor_type, actor_id, action, entity_type, entity_id, reason, request_id, details)
  VALUES (p_actor_type, p_actor_id, p_action, p_entity_type, p_entity_id, p_reason,
          nullif(current_setting('app.request_id', true), '')::uuid, p_details)
  RETURNING id
$$;
