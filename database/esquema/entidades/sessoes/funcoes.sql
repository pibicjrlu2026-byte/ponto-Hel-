-- Sessões e refresh tokens: funções

-- Retorna 'ok', 'invalid', 'expired' ou 'reuse_detected'. Em reuso a família toda
-- e a sessão são revogadas; a função NÃO lança erro para que a API faça COMMIT
-- da revogação (um erro desfaria a revogação).
CREATE FUNCTION sec.rotate_refresh_token(p_token_hash bytea, p_new_refresh_hash bytea,
                                         p_new_access_hash bytea,
                                         p_access_ttl interval DEFAULT interval '15 minutes',
                                         p_refresh_ttl interval DEFAULT interval '30 days')
RETURNS TABLE (outcome text, session_id uuid, account_id uuid, new_refresh_id uuid)
LANGUAGE plpgsql AS $$
DECLARE
  r      sec.refresh_tokens%ROWTYPE;
  s      sec.user_sessions%ROWTYPE;
  v_new  uuid := uuidv7();
BEGIN
  SELECT * INTO r FROM sec.refresh_tokens t WHERE t.token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'invalid'::text, NULL::uuid, NULL::uuid, NULL::uuid; RETURN;
  END IF;

  SELECT * INTO s FROM sec.user_sessions us
  WHERE us.id = r.session_id AND us.created_at = r.session_created_at FOR UPDATE;

  IF r.used_at IS NOT NULL OR r.revoked_at IS NOT NULL THEN
    UPDATE sec.refresh_tokens t SET revoked_at = now(), revoke_reason = 'reuse_detected'
    WHERE t.family_id = r.family_id AND t.session_created_at = r.session_created_at
      AND t.revoked_at IS NULL;
    UPDATE sec.user_sessions us SET revoked_at = now(), revoke_reason = 'refresh_reuse'
    WHERE us.id = s.id AND us.created_at = s.created_at AND us.revoked_at IS NULL;
    PERFORM audit.log('sistema', s.account_id, 'session.refresh_reuse', 'session', s.id::text,
                      NULL, jsonb_build_object('family_id', r.family_id));
    RETURN QUERY SELECT 'reuse_detected'::text, s.id, s.account_id, NULL::uuid; RETURN;
  END IF;

  IF r.expires_at <= now() OR s.revoked_at IS NOT NULL OR s.expires_at <= now() THEN
    RETURN QUERY SELECT 'expired'::text, s.id, s.account_id, NULL::uuid; RETURN;
  END IF;

  INSERT INTO sec.refresh_tokens (id, session_id, session_created_at, family_id, parent_id,
                                  token_hash, expires_at)
  VALUES (v_new, r.session_id, r.session_created_at, r.family_id, r.id,
          p_new_refresh_hash, least(now() + p_refresh_ttl, s.expires_at));

  UPDATE sec.refresh_tokens t SET used_at = now(), replaced_by = v_new
  WHERE t.id = r.id AND t.session_created_at = r.session_created_at;

  UPDATE sec.user_sessions us
  SET token_hash = p_new_access_hash,
      access_expires_at = least(now() + p_access_ttl, s.expires_at),
      last_seen_at = now()
  WHERE us.id = s.id AND us.created_at = s.created_at;

  RETURN QUERY SELECT 'ok'::text, s.id, s.account_id, v_new;
END $$;

-- Perfis separados: conta de estabelecimento (CPF ou CNPJ) não entra na
-- interface da usuária, e a usuária não entra no painel do estabelecimento.
CREATE FUNCTION sec.interface_for(t app.account_type) RETURNS app.app_interface
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE t WHEN 'usuaria' THEN 'usuaria'::app.app_interface ELSE 'estabelecimento'::app.app_interface END
$$;

CREATE FUNCTION sec.check_session_interface() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  t app.account_type;
BEGIN
  IF NEW.account_id IS NULL THEN RETURN NEW; END IF;
  SELECT account_type INTO t FROM sec.accounts WHERE id = NEW.account_id;
  IF NEW.interface IS DISTINCT FROM sec.interface_for(t) THEN
    RAISE EXCEPTION 'conta % não pode abrir sessão na interface %', t, NEW.interface
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
