-- Issue #49: o profile passa a ser criado pelo banco quando a conta nasce no
-- Supabase Auth. Antes o app tentava inserir sem sessão, a RLS recusava e o
-- erro era engolido. Também cria a coluna usada pelo server.ts.

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS disguise_code_hash TEXT;

COMMENT ON COLUMN public.profiles.disguise_code_hash IS
    'Hash bcrypt do código do disfarce (nunca o código em claro).';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
    kind public.user_type := CASE WHEN meta->>'user_type' = 'company' THEN 'company'::public.user_type ELSE 'user'::public.user_type END;
BEGIN
    -- Papel e status nunca vêm do cliente além do tipo de conta: status começa 'pending'.
    INSERT INTO public.profiles (id, name, user_type)
    VALUES (NEW.id, LEFT(COALESCE(NULLIF(TRIM(meta->>'name'), ''), 'Usuária'), 80), kind)
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
