-- Base: tipos e domínios

CREATE TYPE app.account_type        AS ENUM ('usuaria', 'parceira');

-- Interface do app em que a sessão foi aberta: cada tipo de conta só entra na sua.
CREATE TYPE app.app_interface       AS ENUM ('usuaria', 'estabelecimento', 'backoffice');

CREATE TYPE app.account_status      AS ENUM ('ativa', 'bloqueada', 'exclusao_solicitada', 'excluida');

CREATE TYPE app.verification_status AS ENUM ('pendente', 'em_analise', 'verificada', 'rejeitada', 'suspensa');

CREATE TYPE app.point_status        AS ENUM ('pendente', 'liberado', 'bloqueado');

CREATE TYPE app.staff_role          AS ENUM ('responsavel', 'atendente');

CREATE TYPE app.occurrence_kind     AS ENUM ('pedido_ajuda', 'denuncia');

CREATE TYPE app.occurrence_category AS ENUM (
  'violencia_fisica', 'violencia_psicologica', 'violencia_sexual', 'violencia_patrimonial',
  'violencia_moral', 'assedio', 'perseguicao', 'ameaca', 'nao_informado', 'outro');

CREATE TYPE app.urgency_level       AS ENUM ('baixa', 'media', 'alta', 'critica');

CREATE TYPE app.occurrence_status   AS ENUM ('aberta', 'reconhecida', 'em_atendimento', 'encerrada', 'cancelada');

CREATE TYPE app.recipient_type      AS ENUM ('ponto', 'contato');

CREATE TYPE app.recipient_status    AS ENUM ('pendente', 'notificada', 'reconhecida', 'encerrada', 'falhou');

CREATE TYPE app.outcome_type        AS ENUM ('acolhida', 'policia', 'saude', 'familia', 'sem_contato', 'outro');

CREATE TYPE app.moderation_status   AS ENUM ('pendente', 'aprovada', 'rejeitada', 'sinalizada');

CREATE TYPE app.device_platform     AS ENUM ('android', 'ios');

CREATE TYPE app.push_status         AS ENUM ('enviada', 'falhou', 'token_invalido');

CREATE TYPE app.consent_purpose     AS ENUM (
  'termos_uso', 'politica_privacidade', 'localizacao_alerta', 'contatos_confianca', 'analytics_agregado');

CREATE TYPE app.official_unit_type  AS ENUM (
  'deam', 'cram', 'casa_mulher_brasileira', 'defensoria', 'juizado_violencia_domestica',
  'hospital_referencia', 'centro_referencia_lgbt', 'outro');

CREATE TYPE audit.actor_type        AS ENUM ('admin', 'conta', 'sistema', 'etl');

-- 32 bytes exatos (HMAC-SHA256 / SHA-256).
CREATE DOMAIN sec.bidx   AS bytea CHECK (octet_length(VALUE) = 32);

CREATE DOMAIN sec.sha256 AS bytea CHECK (octet_length(VALUE) = 32);

-- CNPJ: 12 posições alfanuméricas + 2 dígitos verificadores (formato alfanumérico
-- da Receita a partir de 2026; os numéricos antigos continuam válidos).
CREATE DOMAIN app.cnpj   AS text  CHECK (VALUE ~ '^[0-9A-Z]{12}[0-9]{2}$');

CREATE DOMAIN app.cep    AS text  CHECK (VALUE ~ '^[0-9]{8}$');

-- Telefone público do ponto (não é dado pessoal da usuária), formato E.164.
CREATE DOMAIN app.phone_e164 AS text CHECK (VALUE ~ '^\+[1-9][0-9]{7,14}$');

-- PHC do Argon2id: $argon2id$v=19$m=<KiB>,t=<iterações>,p=<paralelismo>$<salt>$<hash>
CREATE DOMAIN sec.argon2id_phc AS text
  CHECK (VALUE ~ '^\$argon2id\$v=19\$m=[0-9]+,t=[0-9]+,p=[0-9]+\$[A-Za-z0-9+/]{16,}\$[A-Za-z0-9+/]{32,}$');

COMMENT ON DOMAIN sec.argon2id_phc IS
  'Hash de senha no formato PHC do Argon2id. Salt e parâmetros estão dentro da string; por isso não existe coluna password_salt.';
