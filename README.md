# Ponto Helô — Mapeando Proteção

Plataforma baseada em geolocalização que identifica, credencia e dá visibilidade a pequenos comércios que atuam como **pontos seguros de acolhimento** para mulheres em situação de risco. O projeto nasceu na parte alta de Maceió (AL), no enfrentamento à violência contra a mulher e ao feminicídio, e foi pensado para ser replicado em outros territórios vulneráveis.

Os estabelecimentos credenciados recebem o selo **"Ponto de Acolhimento"** e passam a integrar uma rede territorial de proteção. A coleta, a validação e a organização dos dados de campo são feitas por estudantes da rede pública, que participam do desenvolvimento como protagonistas.

> **Status:** MVP em desenvolvimento. O código atual é um protótipo web e **não deve ser usado em situações reais** até que as correções de segurança listadas nas [issues](https://github.com/pibicjrlu2026-byte/ponto-Hel-/issues) sejam concluídas.

## Objetivos do projeto

**Objetivo geral:** desenvolver e validar um MVP baseado em geolocalização para identificar, credenciar e integrar pequenos comércios como pontos de acolhimento, estruturando uma rede territorial de proteção com potencial de replicação.

**Objetivos específicos:**

1. Mapear e georreferenciar comércios com potencial para atuar como pontos de acolhimento.
2. Definir critérios técnicos de credenciamento e implementar o selo de ponto seguro.
3. Construir um banco de dados territorial com informações qualificadas dos participantes.
4. Construir e validar um MVP com interface de geolocalização para consulta pública dos pontos.
5. Capacitar estudantes da rede pública na coleta, validação e organização dos dados.
6. Realizar testes de usabilidade com a comunidade e os estabelecimentos.
7. Avaliar o impacto inicial da rede na segurança territorial das mulheres.
8. Estruturar um modelo de replicação e escalabilidade para outros territórios.

**Metas do MVP:** 30 a 50 estabelecimentos credenciados, 100 a 300 usuárias na fase de testes com feedback estruturado, e um modelo de negócio validado com Business Model Canvas e Lean Startup.

## O que já está implementado

| Funcionalidade | Situação | Onde |
|---|---|---|
| Mapa com os pontos parceiros e a localização da usuária | Protótipo (Leaflet + OpenStreetMap) | `components/MapPlaceholder.tsx` |
| Cadastro de usuária e de empresa, com marcação do local no mapa | Protótipo | `components/SignupPage.tsx` |
| Login, verificação de e-mail e recuperação de senha | Parcial (Supabase Auth com dados locais de apoio) | `App.tsx`, `services/db.ts` |
| Painel do parceiro: alertas recebidos e registro do desfecho do atendimento | Parcial | `App.tsx` (CompanyPage) |
| Gráfico de ocorrências e desfechos por parceiro | Protótipo | `components/PartnerOccurrencesChartCard.tsx` |
| Manual de procedimentos para funcionários dos pontos | Implementado (conteúdo estático) | `components/ProceduresManual.tsx` |
| Botão de emergência (ligação para o 190) | Protótipo | `src/hooks/useEmergency.ts` |
| Alerta para o ponto parceiro e para o contato de confiança | Protótipo, ainda não entrega o alerta entre aparelhos | `src/hooks/useEmergency.ts`, `services/db.ts` |
| Modo disfarce (tela de calculadora) | Protótipo | `components/CalculatorDisguise.tsx` |
| Esquema do banco (Supabase/PostgreSQL com RLS) | Rascunho | `supabase/schema.sql` |

Botão de emergência, alertas e modo disfarce vão além do escopo original do MVP: a proposta os indicava como melhorias futuras.

## O que falta, comparado à proposta

- **Credenciamento e selo:** não há fluxo de aprovação, critérios técnicos nem selo. Hoje qualquer empresa cadastrada aparece no mapa sem validação.
- **Coleta de campo pelas estudantes:** não há formulário ou painel para mapeamento, validação e padronização dos dados coletados no território.
- **Banco de dados territorial:** boa parte dos dados ainda fica no aparelho (localStorage). Os parceiros iniciais estão fixos no código.
- **Consulta pública:** o mapa exige entrar no app (ou usar o acesso de visitante) e não tem filtros de busca nem identificação visual do selo.
- **Testes de usabilidade e métricas:** não há coleta de feedback nem medição de uso (acessos, adesão, engajamento) para validar as metas do MVP.
- **Avaliação de impacto:** há registro de desfechos por parceiro, mas não há relatório consolidado da rede.
- **Replicação:** o território está fixo em Maceió. Não há configuração de outras regiões.
- **Segurança e privacidade:** há falhas a corrigir antes de qualquer uso real, além da revisão de conformidade com a LGPD para os dados de localização.
- **App mobile:** o protótipo é web. O plano de migração está na issue [#52](https://github.com/pibicjrlu2026-byte/ponto-Hel-/issues/52).

O detalhamento técnico de cada pendência está nas [issues do repositório](https://github.com/pibicjrlu2026-byte/ponto-Hel-/issues).

## Tecnologias

- **Front-end:** React 19, TypeScript, Vite, Tailwind CSS, Leaflet, Recharts
- **Back-end:** Node.js + Express (rotas auxiliares), Supabase (Auth, PostgreSQL, Realtime)
- **IA:** Google Gemini (resumo de avaliações, em avaliação)
- **Próximo passo:** React Native + Expo para o app mobile

## Como rodar localmente

Pré-requisitos: Node.js 22 ou superior e um projeto no Supabase (opcional para explorar a interface).

```bash
npm install
cp .env.example .env   # preencha as variáveis
npm run dev            # http://localhost:3000
```

Variáveis em `.env.example`:

| Variável | Uso |
|---|---|
| `VITE_SUPABASE_URL` | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Chave pública (anon) do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de servidor. Nunca commitar nem expor no navegador |
| `GEMINI_API_KEY` | Chave da API do Gemini, usada só no servidor |

Para criar o banco, rode `supabase/schema.sql` no editor SQL do Supabase.

## Metodologia

O desenvolvimento segue três etapas de pesquisa (coleta, tratamento e análise de dados) e ciclos iterativos de construção, teste e aprendizado (Lean Startup). A validação do MVP usa métricas de adesão dos comércios, usabilidade da plataforma e engajamento da comunidade.

## Contribuindo

1. Escolha uma issue aberta e comente que vai trabalhar nela.
2. Crie uma branch a partir da `main`.
3. Abra um pull request referenciando a issue.

Problemas de segurança devem ser comunicados de forma privada aos mantenedores, não em issues públicas.
