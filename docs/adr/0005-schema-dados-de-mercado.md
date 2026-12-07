# ADR 0005 — Schema de dados de mercado e isolamento do Data API

- Status: aceito
- Data: 2026-12-07
- Detalhes: [proposta 0001](../proposals/0001-market-data-schema.md) (decisões D1–D5 aprovadas)

## Decisão

- Todas as tabelas no schema PostgreSQL **`cryptoradar`**, inclusive `_prisma_migrations`. O Prisma 7.10.1
  não tem opção de configuração para isso, então `resolveCliDatabaseUrl` força `schema=cryptoradar` na URL
  da CLI e rejeita qualquer outro valor.
- O Data API do Supabase fica **desligado** (ação manual no painel). Além disso, a migração revoga
  `anon`/`authenticated` do schema.
- A migração versionada é o SQL aprovado, com **nomes totalmente qualificados**. A versão que o Prisma gera
  com `schema=` na URL usa nomes não qualificados e depende do `search_path`. O resultado foi verificado
  sem divergência (`migrate diff` do banco contra o schema: "No difference detected").
- Integridade garantida também no banco (CHECKs do candle, `data_gap`, liquidações, índice parcial de
  universo ativo) e `ON DELETE RESTRICT` em todas as FKs.
- Retenção configurável e dimensionada para o plano Free (~262 MB de dados de mercado em regime).

## Consequências

- Mudanças futuras no schema seguem o fluxo: proposta → aprovação → `db:migrate:create` (local) → revisão
  do SQL → testes de integração → aplicação no Supabase só com autorização.
- Migrações adicionais geradas pelo Prisma virão sem qualificação. Isso é aceitável porque a CLI sempre
  conecta com `schema=cryptoradar`, mas a revisão deve conferir isso.
