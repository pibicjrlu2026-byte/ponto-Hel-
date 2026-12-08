-- Horários, exceções e feriados: dados de referência

-- Exemplos. O calendário completo vem do ETL (ver README §7).
INSERT INTO app.holidays (holiday_date, scope, ibge_code, name) VALUES
  ('2026-12-25', 'nacional',  NULL,    'Natal'),
  ('2027-01-01', 'nacional',  NULL,    'Confraternização Universal'),
  ('2027-09-16', 'estadual',  27,      'Emancipação Política de Alagoas'),
  ('2027-08-27', 'municipal', 2704302, 'Nossa Senhora dos Prazeres (padroeira de Maceió)');
