-- Contas, perfil e consentimento: dados de referência

-- Termo vigente no app hoje (consentVersion = '2026-12'). Hash ilustrativo.
INSERT INTO app.consent_terms (purpose, version, document_url, document_sha256, published_at) VALUES
  ('termos_uso',           '2026-12', 'https://pontohelo.example/termos/2026-12',
   public.digest('termos_uso 2026-12', 'sha256'), '2026-12-01'),
  ('politica_privacidade', '2026-12', 'https://pontohelo.example/privacidade/2026-12',
   public.digest('politica_privacidade 2026-12', 'sha256'), '2026-12-01'),
  ('localizacao_alerta',   '2026-12', 'https://pontohelo.example/privacidade/2026-12#localizacao',
   public.digest('localizacao_alerta 2026-12', 'sha256'), '2026-12-01');
