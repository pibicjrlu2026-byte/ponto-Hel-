## O que muda

<!-- Resumo curto. Use "Closes #N" para fechar a issue ao fazer o merge. -->

## Como testar

<!-- Passos, prints ou vídeo (sem dados reais de ninguém). -->

## Checklist

**Testes**
- [ ] `npm run typecheck` e `npm test` passam em `mobile/` e/ou `backend/`.
- [ ] Mudou `mobile/firebase/firestore.rules`? `npm run test:rules` passa e há teste para a regra nova.
- [ ] Regra de negócio nova tem teste.

**Acessibilidade**
- [ ] Elementos tocáveis têm `accessibilityLabel` e área de toque de pelo menos 48 dp.
- [ ] Texto legível com a fonte do sistema ampliada e contraste suficiente (claro e escuro).
- [ ] Nada depende só de cor para ser entendido.

**Segurança**
- [ ] Nenhum segredo, chave, `.env` ou `google-services.json` no diff.
- [ ] Rota nova da API passa por `endpoint()` e exige login (`authorize`) quando lida com dados de alguém.
- [ ] Permissão nova no Android? Justificada (e não está em `blockedPermissions` por um motivo).
- [ ] O APK continua dentro do orçamento de tamanho (`docs/desempenho.md`).

**LGPD**
- [ ] Coleta ou guarda dado pessoal novo? Atualizei o inventário e a retenção em `docs/lgpd.md`.
- [ ] Nenhum dado pessoal em logs, URLs, mensagens de erro ou artefatos do CI.
- [ ] Prints e vídeos usam contas de teste e CPFs fictícios.
