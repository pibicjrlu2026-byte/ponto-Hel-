-- Manutenção de partições: funções

CREATE FUNCTION app.create_monthly_partition(p_parent regclass, p_month date)
RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_start  timestamptz := (date_trunc('month', p_month)::timestamp AT TIME ZONE 'UTC');
  v_end    timestamptz := ((date_trunc('month', p_month) + interval '1 month')::timestamp AT TIME ZONE 'UTC');
  v_schema text;
  v_table  text;
  v_name   text;
  v_block  boolean;
BEGIN
  SELECT n.nspname, c.relname INTO v_schema, v_table
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.oid = p_parent AND c.relkind = 'p';
  IF v_table IS NULL THEN
    RAISE EXCEPTION '% não é tabela particionada', p_parent;
  END IF;

  v_name := v_table || '_p' || to_char(p_month, 'YYYYMM');
  IF to_regclass(format('%I.%I', v_schema, v_name)) IS NOT NULL THEN
    RETURN NULL;  -- já existe
  END IF;

  -- Limites em UTC: o instante é o mesmo qualquer que seja o TimeZone da sessão.
  EXECUTE format('CREATE TABLE %I.%I PARTITION OF %s FOR VALUES FROM (%L) TO (%L)',
                 v_schema, v_name, p_parent, v_start, v_end);

  -- TRUNCATE direto na partição não dispara trigger da tabela mãe: replica o bloqueio.
  SELECT block_truncate INTO v_block FROM app.partition_policies WHERE parent_table = p_parent;
  IF coalesce(v_block, false) THEN
    EXECUTE format('CREATE TRIGGER block_truncate BEFORE TRUNCATE ON %I.%I
                    FOR EACH STATEMENT EXECUTE FUNCTION audit.tg_block_mutation()', v_schema, v_name);
  END IF;
  RETURN format('%I.%I', v_schema, v_name);
END $$;

-- Rodar diariamente (pg_cron ou job externo). Cria do mês atual até N meses à frente.
CREATE FUNCTION app.ensure_future_partitions(p_months_ahead int DEFAULT 3, p_months_back int DEFAULT 0)
RETURNS SETOF text
LANGUAGE plpgsql AS $$
DECLARE
  pol record;
  m   int;
  r   text;
BEGIN
  FOR pol IN SELECT parent_table FROM app.partition_policies ORDER BY archive_order DESC LOOP
    FOR m IN -p_months_back .. p_months_ahead LOOP
      r := app.create_monthly_partition(pol.parent_table,
                                        (date_trunc('month', now()) + make_interval(months => m))::date);
      IF r IS NOT NULL THEN RETURN NEXT r; END IF;
    END LOOP;
  END LOOP;
END $$;

-- Desanexa partições mais antigas que hot_months, na ordem segura (filhas antes).
-- 'drop'    -> apaga (trajeto, push, refresh tokens: sem valor depois do prazo).
-- 'archive' -> move para o schema archive (opcionalmente para tablespace barato),
--              remove as FKs da tabela desanexada e espera a exportação para Parquet.
CREATE FUNCTION app.detach_expired_partitions(p_now timestamptz DEFAULT now(),
                                              p_cold_tablespace name DEFAULT NULL)
RETURNS TABLE (parent text, partition_name text, action text)
LANGUAGE plpgsql AS $$
DECLARE
  pol     record;
  part    record;
  fk      record;
  v_limit date;
BEGIN
  FOR pol IN SELECT * FROM app.partition_policies ORDER BY archive_order LOOP
    v_limit := (date_trunc('month', p_now) - make_interval(months => pol.hot_months))::date;
    FOR part IN
      SELECT n.nspname AS sch, c.relname AS rel,
             to_date(substring(c.relname FROM '_p([0-9]{6})$'), 'YYYYMM') AS month
      FROM pg_inherits i
      JOIN pg_class c     ON c.oid = i.inhrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE i.inhparent = pol.parent_table
        AND c.relname ~ '_p[0-9]{6}$'
      ORDER BY 3
    LOOP
      CONTINUE WHEN part.month >= v_limit;

      EXECUTE format('ALTER TABLE %s DETACH PARTITION %I.%I', pol.parent_table, part.sch, part.rel);

      IF pol.on_expire = 'drop' THEN
        EXECUTE format('DROP TABLE %I.%I', part.sch, part.rel);
        parent := pol.parent_table::text; partition_name := part.rel; action := 'drop';
        RETURN NEXT;
        CONTINUE;
      END IF;

      -- FKs herdadas viram constraints próprias ao desanexar e impediriam
      -- desanexar a partição mãe correspondente. A tabela fria não precisa delas.
      -- conparentid = 0: só as FKs de topo (as derivadas somem junto).
      FOR fk IN SELECT conname FROM pg_constraint
                WHERE conrelid = format('%I.%I', part.sch, part.rel)::regclass
                  AND contype = 'f' AND conparentid = 0
      LOOP
        EXECUTE format('ALTER TABLE %I.%I DROP CONSTRAINT %I', part.sch, part.rel, fk.conname);
      END LOOP;

      EXECUTE format('ALTER TABLE %I.%I SET SCHEMA archive', part.sch, part.rel);
      IF p_cold_tablespace IS NOT NULL THEN
        EXECUTE format('ALTER TABLE archive.%I SET TABLESPACE %I', part.rel, p_cold_tablespace);
      END IF;
      parent := pol.parent_table::text; partition_name := 'archive.' || part.rel; action := 'archive';
      RETURN NEXT;
    END LOOP;
  END LOOP;
END $$;

COMMENT ON FUNCTION app.detach_expired_partitions(timestamptz, name) IS
  'Retenção. Rodar mensalmente com o papel dono. Antes de apagar as tabelas de archive, exportar para Parquet (consultas.sql §6).';
