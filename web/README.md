# Protótipo web (legado)

> Esta pasta guarda o **protótipo web original** do Ponto Helô (React + Vite + Supabase). Ele **não é mais mantido**: o app atual está em [`../mobile`](../mobile) e a API em [`../backend`](../backend). Problemas de segurança conhecidos deste protótipo estão nas issues do repositório; não publique esta versão.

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

