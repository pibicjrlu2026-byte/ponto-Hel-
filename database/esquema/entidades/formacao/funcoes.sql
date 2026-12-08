-- Formação básica dos pontos de apoio: funções

CREATE FUNCTION app.current_training_version() RETURNS integer
LANGUAGE sql STABLE AS $$
  SELECT max(version) FROM app.training_protocol_versions
$$;

-- Estado da formação de um ponto num instante.
--   nao_iniciada          nunca concluiu: fora do mapa
--   em_dia                concluiu a versão vigente
--   atualizacao_pendente  concluiu uma anterior e ainda está no prazo: segue no mapa
--   vencida               prazo da versão seguinte à concluída passou: fora do mapa
CREATE FUNCTION app.point_training_status(p_point_id uuid, p_at timestamptz DEFAULT now())
RETURNS TABLE (status text, visible_on_map boolean, completed_version integer,
               completed_at timestamptz, due_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, app AS $$
  WITH last AS (
    SELECT version, completed_at
    FROM app.support_point_trainings
    WHERE point_id = p_point_id AND completed_at <= p_at
    ORDER BY version DESC
    LIMIT 1
  ),
  current_version AS (
    SELECT max(version) AS version
    FROM app.training_protocol_versions
    WHERE published_at <= p_at
  ),
  next_version AS (
    SELECT v.published_at + make_interval(days => v.grace_days) AS due_at
    FROM app.training_protocol_versions v, last
    WHERE v.version > last.version AND v.published_at <= p_at
    ORDER BY v.version
    LIMIT 1
  )
  SELECT
    CASE
      WHEN last.version IS NULL THEN 'nao_iniciada'
      WHEN last.version >= current_version.version THEN 'em_dia'
      WHEN p_at < next_version.due_at THEN 'atualizacao_pendente'
      ELSE 'vencida'
    END,
    last.version IS NOT NULL
      AND (last.version >= current_version.version OR p_at < next_version.due_at),
    last.version,
    last.completed_at,
    next_version.due_at
  FROM current_version
  LEFT JOIN last ON true
  LEFT JOIN next_version ON true
$$;

COMMENT ON FUNCTION app.point_training_status(uuid, timestamptz) IS
  'Selo de formação calculado na leitura. Um ponto liberado só aparece no mapa com visible_on_map = true.';

-- Corrige e registra a tentativa dentro do banco: o gabarito nunca sai daqui.
-- p_answers = {"questionId": índiceEscolhido, ...}
CREATE FUNCTION app.submit_training(p_point_id uuid, p_version integer, p_answers jsonb,
                                    p_app_version text DEFAULT NULL)
RETURNS TABLE (passed boolean, score_percent smallint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, app AS $$
DECLARE
  v app.training_protocol_versions;
  total integer;
  correct integer;
  score smallint;
BEGIN
  IF NOT app.is_staff_of_point(p_point_id) THEN
    RAISE EXCEPTION 'conta não é da equipe do ponto' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO v FROM app.training_protocol_versions WHERE version = p_version;
  IF v.version IS NULL OR v.version <> app.current_training_version() THEN
    RAISE EXCEPTION 'versão % não é a vigente', p_version USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*), count(*) FILTER (WHERE p_answers -> k.key = k.value)
    INTO total, correct
  FROM jsonb_each(v.answer_key) AS k;
  score := round(100.0 * correct / greatest(total, 1));

  IF score >= v.pass_percent THEN
    INSERT INTO app.support_point_trainings (point_id, version, score_percent, completed_by)
    VALUES (p_point_id, p_version, score, app.current_account_id())
    ON CONFLICT (point_id, version) DO NOTHING;
  ELSE
    INSERT INTO app.training_events (point_id, version, event_type, actor_account_id, metadata)
    VALUES (p_point_id, p_version, 'reprovada', app.current_account_id(),
            jsonb_build_object('score_percent', score, 'app_version', p_app_version));
  END IF;
  RETURN QUERY SELECT score >= v.pass_percent, score;
END $$;

-- Pontos que o mapa público mostra: liberados pelo backoffice e com formação válida.
CREATE VIEW app.v_points_on_map WITH (security_barrier) AS
SELECT p.id, p.public_id, p.name, p.activity, p.location, p.phone,
       t.status AS training_status, t.completed_version AS training_version,
       t.completed_at AS training_completed_at, t.due_at AS training_due_at
FROM app.support_points p
CROSS JOIN LATERAL app.point_training_status(p.id) t
WHERE p.status = 'liberado' AND t.visible_on_map;

CREATE FUNCTION app.tg_training_events_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'training_events é só de inserção: % não permitido', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END $$;

CREATE FUNCTION app.tg_log_point_created() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, app AS $$
BEGIN
  INSERT INTO app.training_events (point_id, version, event_type, actor_account_id)
  VALUES (NEW.id, app.current_training_version(), 'cadastro', app.current_account_id());
  RETURN NEW;
END $$;

CREATE FUNCTION app.tg_log_training_completed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, app AS $$
BEGIN
  INSERT INTO app.training_events (point_id, version, event_type, actor_account_id, metadata)
  SELECT NEW.point_id, NEW.version, 'concluida', NEW.completed_by,
         jsonb_build_object('score_percent', NEW.score_percent,
                            'content_sha256', encode(v.content_sha256, 'hex'))
  FROM app.training_protocol_versions v
  WHERE v.version = NEW.version;
  RETURN NEW;
END $$;

-- Versão nova: registra o prazo de cada ponto que já tinha concluído alguma versão.
CREATE FUNCTION app.tg_log_version_published() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, app AS $$
BEGIN
  INSERT INTO app.training_events (point_id, version, event_type, actor_admin_id, metadata)
  SELECT DISTINCT t.point_id, NEW.version, 'versao_publicada'::app.training_event_type, NEW.published_by,
         jsonb_build_object('due_at', NEW.published_at + make_interval(days => NEW.grace_days),
                            'content_sha256', encode(NEW.content_sha256, 'hex'))
  FROM app.support_point_trainings t;
  RETURN NEW;
END $$;
