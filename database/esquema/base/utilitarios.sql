-- Base: funções utilitárias

-- Conta autenticada na transação atual. A API faz, a cada transação:
--   SET LOCAL app.account_id = '<uuid>';   (funciona com pgBouncer em modo transaction)
CREATE FUNCTION app.current_account_id() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT nullif(current_setting('app.account_id', true), '')::uuid
$$;

CREATE FUNCTION app.current_admin_id() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT nullif(current_setting('app.admin_id', true), '')::uuid
$$;

-- Protocolo público da ocorrência: 96 bits aleatórios em hexadecimal.
-- Não é sequencial (não revela volume) e não carrega data.
CREATE FUNCTION app.new_public_id() RETURNS text
LANGUAGE sql VOLATILE AS $$
  SELECT 'PH' || upper(encode(public.gen_random_bytes(12), 'hex'))
$$;

CREATE FUNCTION app.tg_set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;
