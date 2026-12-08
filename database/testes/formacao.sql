-- Fluxo da formação dos pontos, do cadastro ao vencimento do prazo.
-- Roda numa transação e desfaz tudo no fim. Falha com erro se algo divergir.
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/testes/formacao.sql

BEGIN;

CREATE FUNCTION pg_temp.expect(cond boolean, what text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF cond IS DISTINCT FROM true THEN RAISE EXCEPTION 'falhou: %', what; END IF;
END $$;

INSERT INTO sec.data_keys (id, scope_type, kek_id, kek_version, wrapped_dek)
VALUES ('00000000-0000-7000-8000-000000000001', 'sistema', 'kek-teste', 1, '\x00');
INSERT INTO sec.admin_users (id, email, display_name, password_hash, mfa_secret_enc, mfa_dek_id)
VALUES ('00000000-0000-7000-8000-0000000000a1', 'admin@teste.invalid', 'Admin',
        '$argon2id$v=19$m=65536,t=3,p=4$c2FsdHNhbHRzYWx0c2FsdA$aGFzaGhhc2hoYXNoaGFzaGhhc2hoYXNoaGFzaGhhc2g',
        '\x00', '00000000-0000-7000-8000-000000000001');
INSERT INTO sec.accounts (id, account_type, cpf_bidx)
VALUES ('00000000-0000-7000-8000-0000000000b1', 'parceira', decode(repeat('ab', 32), 'hex'));
INSERT INTO app.partner_companies (id, cnpj, legal_name, owner_account_id)
VALUES ('00000000-0000-7000-8000-0000000000c1', '11222333000181', 'Mercado Teste',
        '00000000-0000-7000-8000-0000000000b1');

-- Versão 1 publicada há 60 dias.
INSERT INTO app.training_protocol_versions (version, title, content, answer_key, content_sha256, grace_days, published_at, published_by)
VALUES (1, 'Formação básica', '{"modules": []}', '{"q1": 0, "q2": 2, "q3": 1, "q4": 3, "q5": 0}',
        sha256('v1'), 30, now() - interval '60 days', '00000000-0000-7000-8000-0000000000a1');

SET LOCAL app.account_id = '00000000-0000-7000-8000-0000000000b1';
INSERT INTO app.support_points (id, company_id, name, address_street, address_district, location, status, approved_at)
VALUES ('00000000-0000-7000-8000-0000000000d1', '00000000-0000-7000-8000-0000000000c1', 'Mercado Teste',
        'Rua Teste', 'Centro', 'SRID=4326;POINT(-35.7 -9.6)', 'liberado', now() - interval '50 days');
INSERT INTO app.support_point_staff (point_id, account_id, staff_role)
VALUES ('00000000-0000-7000-8000-0000000000d1', '00000000-0000-7000-8000-0000000000b1', 'responsavel');

SELECT pg_temp.expect((SELECT status = 'nao_iniciada' AND NOT visible_on_map
                       FROM app.point_training_status('00000000-0000-7000-8000-0000000000d1')),
                      'ponto liberado sem formação fica fora do mapa');
SELECT pg_temp.expect(NOT EXISTS (SELECT 1 FROM app.v_points_on_map), 'mapa vazio antes da formação');
SELECT pg_temp.expect(EXISTS (SELECT 1 FROM app.training_events WHERE event_type = 'cadastro'), 'evento de cadastro');

-- Reprova com 2 de 5 (40%), aprova com 5 de 5.
SELECT pg_temp.expect((SELECT NOT passed AND score_percent = 40 FROM app.submit_training(
  '00000000-0000-7000-8000-0000000000d1', 1, '{"q1": 0, "q2": 2, "q3": 0, "q4": 0, "q5": 1}', '1.4.0')),
  'reprovação com 40%');
SELECT pg_temp.expect((SELECT passed AND score_percent = 100 FROM app.submit_training(
  '00000000-0000-7000-8000-0000000000d1', 1, '{"q1": 0, "q2": 2, "q3": 1, "q4": 3, "q5": 0}', '1.4.0')),
  'aprovação com 100%');
SELECT pg_temp.expect((SELECT status = 'em_dia' AND visible_on_map
                       FROM app.point_training_status('00000000-0000-7000-8000-0000000000d1')),
                      'formação em dia aparece no mapa');
SELECT pg_temp.expect((SELECT count(*) = 1 FROM app.v_points_on_map), 'ponto no mapa com selo');

-- Versão 2 publicada há 10 dias, prazo de 30: atualização pendente, segue no mapa.
INSERT INTO app.training_protocol_versions (version, title, content, answer_key, content_sha256, grace_days, published_at, published_by)
VALUES (2, 'Formação básica (revisão)', '{"modules": []}', '{"q1": 1}', sha256('v2'), 30,
        now() - interval '10 days', '00000000-0000-7000-8000-0000000000a1');
SELECT pg_temp.expect((SELECT status = 'atualizacao_pendente' AND visible_on_map
                         AND due_at::date = (now() + interval '20 days')::date
                       FROM app.point_training_status('00000000-0000-7000-8000-0000000000d1')),
                      'versão nova dá prazo e mantém no mapa');
SELECT pg_temp.expect(EXISTS (SELECT 1 FROM app.training_events
                              WHERE event_type = 'versao_publicada' AND version = 2 AND metadata ? 'due_at'),
                      'publicação registra o prazo do ponto');

-- 40 dias depois o prazo venceu: sai do mapa.
SELECT pg_temp.expect((SELECT status = 'vencida' AND NOT visible_on_map
                       FROM app.point_training_status('00000000-0000-7000-8000-0000000000d1', now() + interval '25 days')),
                      'prazo vencido tira do mapa');

-- Versão antiga não é aceita; a trilha não pode ser alterada.
DO $$ BEGIN
  PERFORM app.submit_training('00000000-0000-7000-8000-0000000000d1', 1, '{}');
  RAISE EXCEPTION 'falhou: aceitou versão antiga';
EXCEPTION WHEN check_violation THEN NULL;
END $$;
DO $$ BEGIN
  UPDATE app.training_events SET metadata = '{}';
  RAISE EXCEPTION 'falhou: trilha alterada';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;

SELECT event_type, version, metadata FROM app.training_events ORDER BY occurred_at, event_type;

ROLLBACK;
