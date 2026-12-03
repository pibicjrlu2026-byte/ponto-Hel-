# Ponto Helô — Mapeando Proteção

Rede de comércios de bairro que acolhem mulheres em situação de risco. Cada estabelecimento credenciado recebe o selo **"Ponto de Acolhimento"** e aparece num mapa digital, para que a mulher encontre o apoio mais próximo.

O projeto começou na parte alta de Maceió (AL) e foi desenhado para ser levado a outros territórios vulneráveis. Estudantes da rede pública fazem o mapeamento em campo e a validação dos dados.

É um projeto de **iniciação científica júnior (PIBIC Jr)** com fomento da **FAPEAL** (Fundação de Amparo à Pesquisa do Estado de Alagoas).

Acompanhe no Instagram: [@ponto_helo](https://www.instagram.com/ponto_helo/)

## Conquistas e eventos

- **2º lugar no Ideathon Meninas na Ciência**, com média final 8,35.
- **Stand na SINPETE** ([@sinpeteoficial](https://www.instagram.com/sinpeteoficial/)), onde a equipe apresentou o projeto, trocou experiências e conheceu outras iniciativas.

> **Status:** MVP em desenvolvimento. Este protótipo web **não deve ser usado em situações reais** antes da conclusão das correções de segurança abertas nas [issues](https://github.com/pibicjrlu2026-byte/ponto-Hel-/issues).

## Objetivos

Validar um MVP que identifique, credencie e conecte comércios locais numa rede de proteção contra a violência de gênero. Para isso, o projeto pretende:

1. Mapear e georreferenciar comércios com perfil para o acolhimento.
2. Definir critérios de credenciamento e o selo.
3. Montar um banco de dados territorial confiável.
4. Oferecer consulta pública dos pontos num mapa.
5. Formar estudantes para coletar e validar os dados.
6. Testar a usabilidade com a comunidade e os comerciantes.
7. Medir o impacto inicial da rede.
8. Deixar um modelo pronto para replicação.

**Metas:** 30 a 50 comércios credenciados, 100 a 300 usuárias em teste e um modelo de negócio validado (Business Model Canvas e Lean Startup).

## Situação atual

| Funcionalidade | Estado | Arquivo |
|---|---|---|
| Mapa com os pontos e a localização da usuária | Protótipo | `components/MapPlaceholder.tsx` |
| Cadastro de usuária e de empresa, com local no mapa | Protótipo | `components/SignupPage.tsx` |
| Login, verificação de e-mail e troca de senha | Parcial | `App.tsx`, `services/db.ts` |
| Painel do parceiro com alertas e desfecho do atendimento | Parcial | `App.tsx` |
| Gráfico de ocorrências por parceiro | Protótipo | `components/PartnerOccurrencesChartCard.tsx` |
| Manual de procedimentos para funcionários | Pronto | `components/ProceduresManual.tsx` |
| Botão de emergência (190) e alertas | Protótipo, alertas ainda não chegam a outros aparelhos | `src/hooks/useEmergency.ts` |
| Modo disfarce (calculadora) | Protótipo | `components/CalculatorDisguise.tsx` |
| Esquema do banco no Supabase | Rascunho | `supabase/schema.sql` |

Emergência, alertas e disfarce não estavam no escopo inicial do MVP; a proposta os previa como evolução.

### Pendências em relação à proposta

- **Credenciamento:** faltam critérios, aprovação e o selo. Toda empresa cadastrada entra no mapa automaticamente.
- **Coleta em campo:** não há formulário para as estudantes registrarem e validarem os comércios.
- **Banco territorial:** parte dos dados fica no aparelho, e os parceiros iniciais estão fixos no código.
- **Consulta pública:** o mapa exige login e não tem filtros nem o selo visível.
- **Métricas:** nada mede adesão, acessos ou usabilidade, que são a base da validação.
- **Replicação:** a região está fixa em Maceió.
- **Segurança e LGPD:** correções obrigatórias antes do uso real.
- **App mobile:** plano na issue [#52](https://github.com/pibicjrlu2026-byte/ponto-Hel-/issues/52).

## Equipe

| Estudante | Área de atuação |
|---|---|
| Alex Yara A. S. | Não definido |
| Paulo Ricardo A. S. | Não definido |
| Erick Emanoel O. | Não definido |
| Gustavo Henrique C. S. | Não definido |
| Jonathan A. S. | Não definido |
| Klarissy Bianca L. S. | Não definido |
| Maria Yara S. A. | Não definido |
| Nicole Gabrielly R. M. (Mike) | Não definido |
| Samara Dany A. S. | Não definido |
| Yasmin Esther F. L. | Não definido |

## Tecnologias

React 19, TypeScript, Vite, Tailwind CSS, Leaflet e Recharts no front-end; Node.js/Express e Supabase (Auth, PostgreSQL, Realtime) no back-end; Google Gemini em teste para resumir avaliações. A versão mobile será feita em React Native com Expo.

## Como rodar

Requer Node.js 22 ou superior. O Supabase é opcional para explorar a interface.

```bash
npm install
cp .env.example .env
npm run dev   # http://localhost:3000
```

| Variável | Uso |
|---|---|
| `VITE_SUPABASE_URL` | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Chave pública do Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave de servidor; nunca commitar |
| `GEMINI_API_KEY` | Chave do Gemini, só no servidor |

O banco é criado rodando `supabase/schema.sql` no editor SQL do Supabase.

## Metodologia

Coleta, tratamento e análise de dados, em ciclos curtos de construção, teste e aprendizado (Lean Startup).

## Como contribuir

Escolha uma issue, crie uma branch a partir da `main` e abra um pull request citando a issue. Falhas de segurança devem ser relatadas em particular aos mantenedores, não em issues públicas.
