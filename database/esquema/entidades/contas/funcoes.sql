-- Contas, perfil e consentimento: funções

CREATE VIEW app.v_current_consents
WITH (security_invoker = true) AS   -- respeita a RLS de user_consents
SELECT DISTINCT ON (uc.account_id, ct.purpose)
       uc.account_id, ct.purpose, ct.version, uc.granted, uc.decided_at
FROM app.user_consents uc
JOIN app.consent_terms ct ON ct.id = uc.term_id
ORDER BY uc.account_id, ct.purpose, uc.decided_at DESC;

-- Exclusão de conta a pedido da titular (LGPD art. 18 VI). Crypto-shredding: as
-- DEKs da conta são destruídas, então cópias em backup/PITR ficam ilegíveis.
CREATE FUNCTION app.erase_account(p_account_id uuid) RETURNS boolean
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM sec.accounts WHERE id = p_account_id AND status <> 'excluida') THEN
    RETURN false;
  END IF;
  PERFORM set_config('app.lgpd_anonymizing', 'on', true);

  -- Ocorrências da titular: anonimiza já (sem esperar 12 meses), encerrando as abertas.
  UPDATE app.occurrences o
     SET status = CASE WHEN o.status IN ('encerrada', 'cancelada') THEN o.status ELSE 'cancelada' END,
         closed_at = coalesce(o.closed_at, now()),
         account_id = NULL, report_enc = NULL, dek_id = NULL,
         location = ST_SnapToGrid(o.location::geometry, 0.01)::geography,
         location_accuracy_m = NULL, location_recorded_at = NULL,
         anonymized_at = now()
   WHERE o.account_id = p_account_id;

  DELETE FROM app.point_reviews  WHERE author_account_id = p_account_id;
  DELETE FROM app.trusted_contacts
   WHERE owner_account_id = p_account_id OR contact_account_id = p_account_id;
  DELETE FROM app.devices         WHERE account_id = p_account_id;
  DELETE FROM app.user_profiles   WHERE account_id = p_account_id;
  DELETE FROM sec.account_pii     WHERE account_id = p_account_id;
  DELETE FROM sec.legacy_credentials WHERE account_id = p_account_id;

  UPDATE sec.data_keys
     SET wrapped_dek = NULL, destroyed_at = now()
   WHERE scope_type = 'conta' AND scope_id = p_account_id AND destroyed_at IS NULL;

  UPDATE sec.accounts
     SET status = 'excluida', deleted_at = now(), cpf_bidx = NULL, password_hash = NULL
   WHERE id = p_account_id;

  PERFORM audit.log('sistema', p_account_id, 'lgpd.erase_account', 'account', p_account_id::text);
  RETURN true;
END $$;
