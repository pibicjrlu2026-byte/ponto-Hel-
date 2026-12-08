-- Criação de Tipos (Enums)
CREATE TYPE public.user_type AS ENUM ('user', 'company');
CREATE TYPE public.user_status AS ENUM ('pending', 'liberado', 'bloqueado');
CREATE TYPE public.trusted_contact_status AS ENUM ('pending', 'accepted');

-- Tabela: profiles
CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    name TEXT NOT NULL,
    user_type public.user_type NOT NULL DEFAULT 'user',
    status public.user_status NOT NULL DEFAULT 'pending',
    avatar_url TEXT,
    trusted_contact_name TEXT,
    trusted_contact_phone TEXT,
    disguise_code_hash TEXT, -- hash bcrypt do código do disfarce (issue #49)
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- O profile é criado pelo banco junto com a conta (issue #49).
-- Definição completa em migrations/20261208000000_profile_trigger_disguise.sql.

-- Tabela: companies
CREATE TABLE public.companies (
    id UUID REFERENCES public.profiles(id) ON DELETE CASCADE PRIMARY KEY,
    cnpj TEXT UNIQUE NOT NULL,
    activity TEXT,
    phone TEXT,
    address TEXT,
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    safe_word_hash TEXT,
    safe_word_updated_at TIMESTAMPTZ
);

-- Tabela: company_alerts
CREATE TABLE public.company_alerts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'aguardando'
);

-- Tabela: attendance_outcomes
CREATE TABLE public.attendance_outcomes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
    alert_id UUID REFERENCES public.company_alerts(id) ON DELETE CASCADE NOT NULL,
    outcome_type TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabela: trusted_contacts
CREATE TABLE public.trusted_contacts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    contact_email TEXT NOT NULL,
    status public.trusted_contact_status NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabela: user_alerts
CREATE TABLE public.user_alerts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    victim_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    contact_email TEXT NOT NULL,
    lat DOUBLE PRECISION,
    lng DOUBLE PRECISION,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Habilitar RLS (Row Level Security)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trusted_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_alerts ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- POLÍTICAS DE SEGURANÇA (RLS)
-- -----------------------------------------------------------------------------

-- 1. Profiles (cada usuário só lê/edita a própria linha)
CREATE POLICY "Users can view own profile" 
    ON public.profiles FOR SELECT 
    USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" 
    ON public.profiles FOR UPDATE 
    USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" 
    ON public.profiles FOR INSERT 
    WITH CHECK (auth.uid() = id);

-- 2. Company Alerts (só a empresa dona pode ler/atualizar seus alertas; qualquer usuário/vítima pode emitir alerta)
CREATE POLICY "Companies can view own alerts" 
    ON public.company_alerts FOR SELECT 
    USING (auth.uid() = company_id);

CREATE POLICY "Companies can update own alerts" 
    ON public.company_alerts FOR UPDATE 
    USING (auth.uid() = company_id);

CREATE POLICY "Allow creating alerts" 
    ON public.company_alerts FOR INSERT 
    WITH CHECK (true);

-- 3. Attendance Outcomes (só a empresa dona pode ler/atualizar seus desfechos)
CREATE POLICY "Companies can view own attendance outcomes" 
    ON public.attendance_outcomes FOR SELECT 
    USING (auth.uid() = company_id);

CREATE POLICY "Companies can update own attendance outcomes" 
    ON public.attendance_outcomes FOR UPDATE 
    USING (auth.uid() = company_id);

CREATE POLICY "Companies can insert own attendance outcomes" 
    ON public.attendance_outcomes FOR INSERT 
    WITH CHECK (auth.uid() = company_id);

-- 4. Companies (Políticas base para acesso privado do parceiro)
-- O parceiro pode ler e editar toda a sua linha (incluindo safe_word_hash)
CREATE POLICY "Companies can manage own data"
    ON public.companies FOR ALL
    USING (auth.uid() = id);

-- 5. Trusted Contacts (O usuário gerencia seus contatos de confiança; o contato convidado pode visualizar seus convites)
CREATE POLICY "Users can manage own trusted contacts"
    ON public.trusted_contacts FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Contacts can view invites sent to them"
    ON public.trusted_contacts FOR SELECT
    USING (auth.jwt() ->> 'email' = contact_email);

-- 6. User Alerts (Alerta de emergência para contatos de confiança)
CREATE POLICY "Allow creating user alerts"
    ON public.user_alerts FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Contacts can view user alerts sent to them"
    ON public.user_alerts FOR SELECT
    USING (auth.jwt() ->> 'email' = contact_email);

-- Habilitar Realtime para user_alerts
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_alerts;

-- -----------------------------------------------------------------------------
-- EXPOSIÇÃO PÚBLICA SEGURA (MAPA)
-- -----------------------------------------------------------------------------
-- Abordagem recomendada no Supabase: Para permitir a leitura pública 
-- de localização e nome (join) sem expor safe_word_hash e sem criar erros
-- de permissão de coluna no PostgREST, criamos uma VIEW segura que consolida
-- os dados necessários para o mapa.

CREATE VIEW public.map_companies AS
SELECT 
    c.id, 
    p.name, 
    c.activity, 
    c.phone, 
    c.address, 
    c.lat, 
    c.lng
FROM public.companies c
JOIN public.profiles p ON c.id = p.id;

-- Garantir que anon e authenticated possam ler apenas essa view
GRANT SELECT ON public.map_companies TO anon, authenticated;
