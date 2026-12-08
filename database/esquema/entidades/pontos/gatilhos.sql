-- Empresas parceiras e pontos de apoio: gatilhos

-- Avaliação só para ponto liberado (regra que já existia no Firestore).
CREATE FUNCTION app.tg_review_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app.support_points WHERE id = NEW.point_id AND status = 'liberado') THEN
    RAISE EXCEPTION 'só é possível avaliar ponto liberado' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
