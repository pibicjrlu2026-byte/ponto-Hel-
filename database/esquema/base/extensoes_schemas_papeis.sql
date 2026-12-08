-- Base: extensões, schemas e papéis

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE EXTENSION IF NOT EXISTS vector;

CREATE SCHEMA IF NOT EXISTS app;      -- dados transacionais do produto

CREATE SCHEMA IF NOT EXISTS sec;      -- identidade, credenciais, chaves, RBAC

CREATE SCHEMA IF NOT EXISTS audit;    -- trilha de auditoria imutável

CREATE SCHEMA IF NOT EXISTS staging;  -- cargas de bases oficiais (ETL)

CREATE SCHEMA IF NOT EXISTS archive;  -- partições desanexadas aguardando exportação

COMMENT ON SCHEMA app IS 'Dados transacionais do app Ponto Helô.';

COMMENT ON SCHEMA sec IS 'Contas, credenciais (só hashes), chaves de dados cifradas, sessões e RBAC.';

COMMENT ON SCHEMA audit IS 'Trilha de auditoria append-only. UPDATE/DELETE/TRUNCATE bloqueados por trigger.';

COMMENT ON SCHEMA staging IS 'Área de pouso do ETL. Nada aqui é lido pelo app.';

COMMENT ON SCHEMA archive IS 'Partições frias já desanexadas, antes de exportar para Parquet e apagar.';

-- Papéis de grupo (NOLOGIN). Os logins reais herdam deles.
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['ph_api', 'ph_backoffice', 'ph_etl', 'ph_dw_export'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOBYPASSRLS', r);
    END IF;
  END LOOP;
END $$;
