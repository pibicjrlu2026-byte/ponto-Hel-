# Modelo de dados (protótipo web, legado)

Este arquivo descrevia tabelas `users`/`tokens` com coluna `salt` que **nunca existiram** no projeto (issue #50). Ele foi substituído por:

- **Protótipo web (Supabase):** o schema real está em [`supabase/schema.sql`](supabase/schema.sql) e nas [`supabase/migrations`](supabase/migrations). A senha fica só no Supabase Auth (`auth.users`); o app não guarda hash de senha. Os tipos em [`types.ts`](types.ts) seguem esse schema (ids UUID em texto, sem `passwordHash`).
- **App Android (atual):** Cloud Firestore, descrito na wiki em [Banco de Dados](https://github.com/pibicjrlu2026-byte/ponto-Hel-/wiki/Banco-de-Dados).
- **Arquitetura alvo em PostgreSQL** (PostGIS, pgvector, criptografia, particionamento, ETL/ELT): [`docs/arquitetura-dados`](../docs/arquitetura-dados).
