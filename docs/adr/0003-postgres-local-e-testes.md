# ADR 0003 — PostgreSQL local e estratégia de testes

- Status: aceito
- Data: 2026-12-07

## Decisão

- PostgreSQL 16 local (nativo ou Docker Compose) com bancos separados para desenvolvimento e testes.
- Vitest com dois projetos: `unit` (sem I/O externo, dependências injetadas) e `integration`
  (PostgreSQL real via `TEST_DATABASE_URL`, execução sequencial).
- Nenhum serviço pago (Neon, hospedagem) é usado nesta fase.

## Consequências

- (+) Testes reproduzíveis, sem custo e sem rede.
- (−) A paridade com o Neon (pooler, versão do Postgres) precisará ser validada quando ele for
  adotado.
