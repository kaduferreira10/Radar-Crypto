# ADR 0004 — Supabase como provedor PostgreSQL

- Status: aceito
- Data: 2026-12-07
- Substitui: a recomendação de Neon da Fase 0 (descartada)

## Decisão

- **Supabase** (projeto exclusivo do CryptoRadar) é o provedor PostgreSQL gerenciado.
- **Prisma 7** continua como ORM; o Supabase é usado apenas como PostgreSQL.
- API e worker são processos persistentes: em execução usam o **pooler em modo sessão**
  (porta 5432, IPv4) ou a **conexão direta** (IPv6). O **modo transação (6543)** não é usado.
- Migrações usam `DIRECT_URL` (conexão direta ou pooler em modo sessão).
- SSL com verificação completa de certificado (CA do Supabase) é obrigatório para conexões remotas,
  tanto em execução quanto na CLI.
- Usuário de banco dedicado `prisma`, conforme a documentação do Supabase, em vez de `postgres`.

## Por que não o modo transação (6543)

Ele não suporta prepared statements; a documentação do Supabase indica `pgbouncer=true`, que é um
parâmetro do engine do Prisma. Com o driver adapter `pg` do Prisma 7 esse comportamento não foi
validado. Como nossos processos são persistentes, o modo sessão atende sem esse risco.

## Validações realizadas

Detalhes e matrizes completas em `docs/database.md` (seção 2). Resumo da auditoria final de SSL
(Prisma 7.10.1, `pg` 8.23.1, `pg-connection-string` 2.14.1, PostgreSQL 16 com CA de teste):

- Execução (`adapter-pg` → `pg`): `verify-full` conecta com a CA certa e recusa CA errada e
  hostname divergente. Parâmetros `ssl*` na URL descartariam a CA e por isso são recusados.
- CLI (schema engine): `sslcert` + `sslaccept=strict` validam cadeia e hostname. **Sem `strict`, a
  CLI aceita CA não confiável**, e só `sslmode=require` não verifica nada. `sslrootcert` é ignorado.
  Todas essas situações são bloqueadas em `cli-url.ts`.

## Riscos e pendências

- A conexão real com o Supabase ainda não foi testada: a rede do ambiente de desenvolvimento não
  permite acesso ao Supabase. Validar no primeiro uso (`pnpm db:check`).
- Tabelas criadas pelo Prisma no schema `public` ficam expostas pela Data API do Supabase se o RLS
  estiver desativado. Mitigação a decidir antes da primeira migração (Fase 1B): desativar a Data API
  e/ou usar um schema dedicado não exposto e/ou habilitar RLS.
- Plano Free (Nano): 60 conexões no Postgres, 200 clientes no pooler. No modo sessão, cada cliente
  ocupa uma conexão até o Pool Size: recomendado `DATABASE_POOL_MAX=4` por processo.
- Plano Free (Nano): tamanho de banco recomendado de 500 MB, abaixo da estimativa anual de candles.
  Retenção e plano a decidir na Fase 1B.
