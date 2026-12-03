import { createClient } from '@supabase/supabase-js';

export function normalizeSupabaseUrl(url?: string): string {
  if (!url) return '';
  let clean = url.trim();
  if (!clean) return '';
  // Se for apenas o project ref do Supabase (ex: 15-30 caracteres alfanuméricos)
  if (/^[a-z0-9]{15,30}$/i.test(clean)) {
    return `https://${clean}.supabase.co`;
  }
  // Se for domínio sem protocolo (ex: ref.supabase.co)
  if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = `https://${clean}`;
  }
  return clean.replace(/\/+$/, '');
}

const isValidUrl = (url: string) => {
  try {
    const parsed = new URL(url);
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && !url.includes('placeholder.supabase.co');
  } catch (e) {
    return false;
  }
};

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const normalizedUrl = normalizeSupabaseUrl(rawUrl);

export const isSupabaseConfigured = Boolean(
  normalizedUrl &&
  isValidUrl(normalizedUrl) &&
  rawKey &&
  rawKey !== 'placeholder-key'
);

const supabaseUrl = isSupabaseConfigured ? normalizedUrl : 'https://placeholder.supabase.co';
const supabaseAnonKey = isSupabaseConfigured ? rawKey : 'placeholder-key';

if (!isSupabaseConfigured) {
  console.info('[Supabase] VITE_SUPABASE_URL ou VITE_SUPABASE_ANON_KEY não configuradas ou incompletas. Operando com dados locais.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: isSupabaseConfigured,
  }
});
