-- Ocorrências (pedidos de ajuda): gatilhos

-- Histórico de status da ocorrência.
CREATE FUNCTION app.tg_occurrence_status_history() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO app.occurrence_status_history
      (occurrence_id, occurrence_created_at, from_status, to_status, actor_account_id, actor_admin_id)
    VALUES (NEW.id, NEW.created_at,
            CASE WHEN TG_OP = 'UPDATE' THEN OLD.status::text END, NEW.status::text,
            app.current_account_id(), app.current_admin_id());
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER status_history AFTER INSERT OR UPDATE OF status ON app.occurrences
  FOR EACH ROW EXECUTE FUNCTION app.tg_occurrence_status_history();

-- Mudança de status do destinatário: histórico + guarda de imutabilidade.
CREATE FUNCTION app.tg_recipient_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'encerrada'
     AND coalesce(current_setting('app.lgpd_anonymizing', true), 'off') <> 'on' THEN
    RAISE EXCEPTION 'destinatário já encerrado não pode mudar' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status = 'reconhecida' AND OLD.status IS DISTINCT FROM 'reconhecida' THEN
    NEW.acknowledged_at := coalesce(NEW.acknowledged_at, now());
    NEW.acknowledged_by := coalesce(NEW.acknowledged_by, app.current_account_id());
  END IF;
  IF NEW.status = 'encerrada' AND OLD.status IS DISTINCT FROM 'encerrada' THEN
    NEW.closed_at := now();                       -- hora do servidor, como no Firestore
    NEW.closed_by := coalesce(NEW.closed_by, app.current_account_id());
    NEW.acknowledged_at := coalesce(NEW.acknowledged_at, now());
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER recipient_guard BEFORE UPDATE ON app.occurrence_recipients
  FOR EACH ROW EXECUTE FUNCTION app.tg_recipient_guard();

CREATE FUNCTION app.tg_recipient_status_sync() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NULL;
  END IF;

  INSERT INTO app.occurrence_status_history
    (occurrence_id, occurrence_created_at, recipient_id, from_status, to_status, actor_account_id)
  VALUES (NEW.occurrence_id, NEW.occurrence_created_at, NEW.id, OLD.status::text, NEW.status::text,
          app.current_account_id());

  -- Primeira confirmação de qualquer destinatário: ocorrência vira "reconhecida".
  IF NEW.status = 'reconhecida' THEN
    UPDATE app.occurrences o SET status = 'reconhecida', status_changed_at = now()
     WHERE o.id = NEW.occurrence_id AND o.created_at = NEW.occurrence_created_at
       AND o.status = 'aberta';
  -- Todos os destinatários resolvidos e ao menos um encerrado: ocorrência encerrada.
  ELSIF NEW.status IN ('encerrada', 'falhou') THEN
    UPDATE app.occurrences o SET status = 'encerrada', closed_at = now(), status_changed_at = now()
     WHERE o.id = NEW.occurrence_id AND o.created_at = NEW.occurrence_created_at
       AND o.status IN ('aberta', 'reconhecida', 'em_atendimento')
       AND NOT EXISTS (SELECT 1 FROM app.occurrence_recipients r
                       WHERE r.occurrence_id = o.id AND r.occurrence_created_at = o.created_at
                         AND r.status NOT IN ('encerrada', 'falhou'))
       AND EXISTS (SELECT 1 FROM app.occurrence_recipients r
                   WHERE r.occurrence_id = o.id AND r.occurrence_created_at = o.created_at
                     AND r.status = 'encerrada');
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER recipient_status_sync AFTER UPDATE OF status ON app.occurrence_recipients
  FOR EACH ROW EXECUTE FUNCTION app.tg_recipient_status_sync();
