# ADR 0003 — PostgreSQL local e estratégia de testes

- Status: aceito
- Data: 2026-12-07

## Decisão

- PostgreSQL 16 local (nativo ou Docker Compose) com bancos separados para desenvolvimento e testes.
- Vitest com dois projetos: `unit` (sem I/O externo, dependências injetadas) e `integration`
  (PostgreSQL real via `TEST_DATABASE_URL`, execução sequencial).
- Nenhum serviço pago é usado nesta fase. Testes de integração só rodam contra PostgreSQL local
  (trava em `health.integration.test.ts`); nunca contra o Supabase.

## Consequências

- (+) Testes reproduzíveis, sem custo e sem rede.
- (−) A paridade com o Supabase (versão do Postgres, pooler) precisa ser validada na primeira
  conexão real (ver ADR 0004).
