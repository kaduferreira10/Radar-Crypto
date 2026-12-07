# Arquitetura

## Visão geral (alvo)

```
 Binance REST/WS ──► [worker] ──► PostgreSQL (Supabase) ◄── [api (Hono)] ◄── [web (React)]
                        │ ingestão → indicadores → motor → interpretação IA
                        └► provedor de IA (adaptador intercambiável)
```

## Princípios

1. **Somente o worker acessa a Binance.** A API lê exclusivamente do banco: um ponto único de
   controle de rate limit e rastreabilidade da origem de todo dado exibido.
2. **Pipeline orientado a candle fechado.** Apenas candles fechados alimentam análises.
3. **Motor quantitativo puro e versionado.** Mesmas entradas + mesma `engineVersion` ⇒ mesmo
   resultado.
4. **Auditabilidade.** Toda execução de análise é registrada, inclusive falhas e execuções parciais.
5. **IA nunca é fonte de dados.** Ela interpreta valores previamente calculados; a saída é validada.
6. **Conexões seguras por padrão.** Bancos remotos exigem SSL com verificação de certificado
   (`docs/database.md`); testes de integração só rodam contra PostgreSQL local.
7. **Fail fast em configuração.** Variáveis de ambiente são validadas na inicialização sem expor
   valores nos erros.

## Dependências entre pacotes

```
apps/api ─┐
          ├─► packages/config ─► zod
apps/worker┤
          ├─► packages/db ─────► @prisma/client + @prisma/adapter-pg (+ packages/config)
          ├─► packages/ingestion ─► packages/binance, packages/db, packages/core
          └─► packages/logger (sem dependências)
packages/core ─► zod
packages/indicators    (funções puras, sem dependências; float64, `null` = indisponível)
packages/engine ─► packages/indicators, packages/core   (puro e versionado; docs/engine.md)
packages/analysis ─► packages/engine, packages/db, packages/ingestion
packages/interpretation ─► packages/engine, packages/core   (resumo por regras, puro; docs/interpretation.md)
apps/api ─► packages/interpretation   (monta o resumo na leitura)
apps/api ─► better-auth   (login do painel; docs/admin.md)
apps/web ─► packages/core, packages/indicators   (só pacotes puros; nunca db/engine/binance)
```

Regras:

- `packages/*` nunca importam de `apps/*`.
- Dependências entre pacotes são declaradas com `workspace:*`.
- Os pacotes internos exportam código TypeScript (`exports: ./src/index.ts`), executado via `tsx`.
  A estratégia de build de produção será definida antes do primeiro deploy (ver roadmap).

## Ainda não implementado (planejado)

Provedor de IA (proposta 0004). Ver [roadmap](roadmap.md). O frontend está em
[docs/web.md](web.md).
