-- Aplica o esquema completo. Uso: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f aplicar.sql
-- A ordem é por fase (todas as tabelas, depois índices, funções...), porque
-- uma entidade referencia outras. Dentro de cada fase, a base vem primeiro.

\ir base/extensoes_schemas_papeis.sql
\ir base/tipos.sql
\ir base/utilitarios.sql

-- Tabelas
\ir entidades/criptografia/tabelas.sql
\ir entidades/backoffice/tabelas.sql
\ir entidades/contas/tabelas.sql
\ir entidades/contatos/tabelas.sql
\ir entidades/aparelhos/tabelas.sql
\ir entidades/sessoes/tabelas.sql
\ir entidades/pontos/tabelas.sql
\ir entidades/horarios/tabelas.sql
\ir entidades/formacao/tabelas.sql
\ir entidades/servicos_publicos/tabelas.sql
\ir entidades/ocorrencias/tabelas.sql
\ir entidades/avaliacoes/tabelas.sql
\ir entidades/auditoria/tabelas.sql
\ir entidades/particoes/tabelas.sql
\ir entidades/etl/tabelas.sql

-- Índices
\ir entidades/contas/indices.sql
\ir entidades/contatos/indices.sql
\ir entidades/aparelhos/indices.sql
\ir entidades/sessoes/indices.sql
\ir entidades/pontos/indices.sql
\ir entidades/formacao/indices.sql
\ir entidades/servicos_publicos/indices.sql
\ir entidades/ocorrencias/indices.sql
\ir entidades/avaliacoes/indices.sql
\ir entidades/auditoria/indices.sql
\ir entidades/etl/indices.sql

-- Funções
\ir entidades/backoffice/funcoes.sql
\ir entidades/contas/funcoes.sql
\ir entidades/sessoes/funcoes.sql
\ir entidades/pontos/funcoes.sql
\ir entidades/horarios/funcoes.sql
\ir entidades/formacao/funcoes.sql
\ir entidades/ocorrencias/funcoes.sql
\ir entidades/avaliacoes/funcoes.sql
\ir entidades/auditoria/funcoes.sql
\ir entidades/particoes/funcoes.sql

-- Gatilhos
\ir base/gatilhos.sql
\ir entidades/pontos/gatilhos.sql
\ir entidades/formacao/gatilhos.sql
\ir entidades/ocorrencias/gatilhos.sql
\ir entidades/avaliacoes/gatilhos.sql
\ir entidades/auditoria/gatilhos.sql
\ir entidades/sessoes/gatilhos.sql

-- Partições
\ir entidades/sessoes/particoes.sql
\ir entidades/ocorrencias/particoes.sql
\ir entidades/auditoria/particoes.sql
\ir entidades/particoes/particoes.sql

-- Row Level Security
\ir entidades/contas/rls.sql
\ir entidades/contatos/rls.sql
\ir entidades/aparelhos/rls.sql
\ir entidades/pontos/rls.sql
\ir entidades/horarios/rls.sql
\ir entidades/formacao/rls.sql
\ir entidades/ocorrencias/rls.sql
\ir entidades/avaliacoes/rls.sql

-- Permissões
\ir base/permissoes.sql
\ir entidades/criptografia/permissoes.sql
\ir entidades/backoffice/permissoes.sql
\ir entidades/contas/permissoes.sql
\ir entidades/sessoes/permissoes.sql
\ir entidades/pontos/permissoes.sql
\ir entidades/formacao/permissoes.sql
\ir entidades/servicos_publicos/permissoes.sql
\ir entidades/ocorrencias/permissoes.sql
\ir entidades/auditoria/permissoes.sql

-- Dados de referência
\ir entidades/backoffice/dados.sql
\ir entidades/contas/dados.sql
\ir entidades/pontos/dados.sql
\ir entidades/horarios/dados.sql
