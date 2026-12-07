-- Consulta pública dos pontos de acolhimento (issues #70 e #80).
-- Expõe só dados públicos de estabelecimentos aprovados; nada de CNPJ,
-- telefone interno, palavra segura ou dados de quem consulta.
CREATE OR REPLACE FUNCTION public.get_public_points()
RETURNS TABLE (
    id UUID,
    name TEXT,
    activity TEXT,
    address TEXT,
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT c.id, p.name, c.activity, c.address, c.lat, c.lng
    FROM public.companies AS c
    JOIN public.profiles AS p ON p.id = c.id
    WHERE p.user_type = 'company'
      AND p.status = 'liberado'
      AND c.lat IS NOT NULL
      AND c.lng IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_public_points() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_points() TO anon, authenticated;
