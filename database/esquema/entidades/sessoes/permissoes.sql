-- Sessões e refresh tokens: permissões

GRANT SELECT, INSERT, UPDATE ON sec.user_sessions, sec.refresh_tokens TO ph_api;
