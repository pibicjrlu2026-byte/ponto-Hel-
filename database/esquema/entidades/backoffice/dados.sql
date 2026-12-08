-- Backoffice e RBAC: dados de referência

INSERT INTO sec.roles (code, description) VALUES
  ('admin_plataforma',    'Gestão geral da plataforma'),
  ('analista_parcerias',  'Verifica empresas e aprova pontos'),
  ('moderadora',          'Modera avaliações'),
  ('dpo',                 'Encarregada de dados (LGPD)'),
  ('auditora',            'Lê a trilha de auditoria');

INSERT INTO sec.permissions (code, description) VALUES
  ('points.approve',              'Aprovar ou bloquear pontos'),
  ('companies.verify',            'Verificar CNPJ e empresa'),
  ('reviews.moderate',            'Moderar avaliações'),
  ('occurrences.read_sensitive',  'Ler relato decifrado (sempre auditado)'),
  ('audit.read',                  'Ler audit_logs'),
  ('lgpd.execute',                'Executar exclusão/anonimização a pedido da titular'),
  ('admins.manage',               'Gerenciar administradoras e papéis');

INSERT INTO sec.role_permissions (role_code, permission_code) VALUES
  ('admin_plataforma', 'points.approve'),
  ('admin_plataforma', 'companies.verify'),
  ('admin_plataforma', 'admins.manage'),
  ('analista_parcerias', 'points.approve'),
  ('analista_parcerias', 'companies.verify'),
  ('moderadora', 'reviews.moderate'),
  ('dpo', 'occurrences.read_sensitive'),
  ('dpo', 'lgpd.execute'),
  ('dpo', 'audit.read'),
  ('auditora', 'audit.read');
