-- Manutenção de partições: tabelas

CREATE TABLE app.partition_policies (
  parent_table    regclass PRIMARY KEY,
  hot_months      smallint NOT NULL CHECK (hot_months BETWEEN 1 AND 120),
  on_expire       text NOT NULL CHECK (on_expire IN ('archive', 'drop')),
  archive_order   smallint NOT NULL,                  -- filhas antes das mães (FK)
  block_truncate  boolean NOT NULL DEFAULT false
);

COMMENT ON TABLE app.partition_policies IS
  'Quantos meses cada tabela fica quente e o que fazer depois: archive (detach + Parquet) ou drop (apagar).';
