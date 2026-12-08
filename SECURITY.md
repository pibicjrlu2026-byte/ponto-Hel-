# Política de segurança

O Ponto Helô lida com dados de mulheres em situação de risco. Se você encontrou uma vulnerabilidade, obrigado por avisar com responsabilidade.

## Como relatar

**Não abra issue pública** nem comente em PR com detalhes da falha.

Use o relato privado do GitHub: **[Report a vulnerability](https://github.com/pibicjrlu2026-byte/ponto-Hel-/security/advisories/new)** (aba *Security* do repositório).

> O relato privado precisa ser ativado pela conta dona do repositório (acompanhado na issue #92). Se o link acima não abrir o formulário, abra uma issue **sem nenhum detalhe técnico** pedindo um contato privado, e a equipe responde por lá.

Inclua, se puder: o que é afetado (app, API, regras do Firestore), como reproduzir, o impacto esperado e se algum dado real foi acessado.

## O que esperar

- **Resposta inicial em até 3 dias úteis.**
- Avaliação e plano de correção em até 10 dias úteis, com atualização no próprio relato.
- Se houver dado pessoal envolvido, seguimos o plano de resposta a incidentes em [`docs/lgpd.md`](docs/lgpd.md#5-plano-de-resposta-a-incidentes), incluindo a comunicação à ANPD quando cabível.
- Crédito no aviso de segurança, se você quiser.

## Escopo

- App Android (`mobile/`), API (`backend/`, `https://ponto-helo-api.vercel.app`), regras do Firestore (`mobile/firebase/firestore.rules`) e o workflow de CI.
- Fora do escopo: o protótipo legado `web/`, ataques de negação de serviço, engenharia social contra a equipe (estudantes menores de idade fazem parte dela) e testes que acessem, alterem ou apaguem dados de outras pessoas. Use contas suas ou o emulador do Firestore.

## Versões

Só a última build da `main` (release `apk-latest`) e a API em produção recebem correções.

Licença do projeto: [`LICENSE`](LICENSE) (todos os direitos reservados). Práticas de operação, segredos e acessos: [`docs/operacao.md`](docs/operacao.md).
