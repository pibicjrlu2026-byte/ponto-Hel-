-- Empresas parceiras e pontos de apoio: dados de referência

INSERT INTO app.support_types (code, label, description) VALUES
  ('acolhimento_imediato', 'Acolhimento imediato', 'Recebe a mulher na hora, em local reservado.'),
  ('espaco_seguro_espera', 'Espaço seguro de espera', 'Pode aguardar com segurança até chegar ajuda.'),
  ('escuta_qualificada',   'Escuta qualificada', 'Equipe treinada para ouvir sem julgamento.'),
  ('apoio_contato',        'Apoio para contatar família ou rede', 'Empresta telefone ou ajuda a ligar.'),
  ('orientacao_rede',      'Orientação sobre a rede de proteção', 'Indica DEAM, CRAM, Defensoria, saúde.'),
  ('acessivel_pcd',        'Acessível', 'Acesso para pessoas com deficiência.');
