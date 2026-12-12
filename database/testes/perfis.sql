-- Perfis separados: cada tipo de conta só abre sessão na sua interface.
-- Roda numa transação e desfaz tudo no fim. Falha com erro se algo divergir.
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/testes/perfis.sql

BEGIN;

CREATE FUNCTION pg_temp.expect(cond boolean, what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF cond IS DISTINCT FROM true THEN RAISE EXCEPTION 'falhou: %', what; END IF;
END $$;

-- Tenta abrir uma sessão; devolve true se o banco aceitou.
CREATE FUNCTION pg_temp.abre(conta uuid, onde app.app_interface) RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO sec.user_sessions (account_id, interface, token_hash, access_expires_at, expires_at)
  VALUES (conta, onde, sha256(public.gen_random_bytes(16)), now() + interval '15 min', now() + interval '1 day');
  RETURN true;
EXCEPTION WHEN insufficient_privilege THEN
  RETURN false;
END $$;

INSERT INTO sec.accounts (id, account_type, cpf_bidx) VALUES
  ('00000000-0000-7000-8000-0000000000d1', 'usuaria',  decode(repeat('cd', 32), 'hex')),
  ('00000000-0000-7000-8000-0000000000d2', 'parceira', decode(repeat('ef', 32), 'hex'));

SELECT pg_temp.expect(pg_temp.abre('00000000-0000-7000-8000-0000000000d1', 'usuaria'), 'usuária entra na interface da usuária');
SELECT pg_temp.expect(NOT pg_temp.abre('00000000-0000-7000-8000-0000000000d1', 'estabelecimento'), 'usuária não entra no painel do estabelecimento');
SELECT pg_temp.expect(pg_temp.abre('00000000-0000-7000-8000-0000000000d2', 'estabelecimento'), 'estabelecimento entra no seu painel');
SELECT pg_temp.expect(NOT pg_temp.abre('00000000-0000-7000-8000-0000000000d2', 'usuaria'), 'estabelecimento (CPF ou CNPJ) não entra na interface da usuária');

-- Trocar a interface de uma sessão aberta também é barrado.
DO $$
BEGIN
  UPDATE sec.user_sessions SET interface = 'usuaria' WHERE account_id = '00000000-0000-7000-8000-0000000000d2';
  RAISE EXCEPTION 'falhou: troca de interface deveria ser barrada';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

\echo 'perfis: ok'
ROLLBACK;
