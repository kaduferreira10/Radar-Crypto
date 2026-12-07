# Proposta 0001 — Schema de dados de mercado

- Status: **aprovada** em 2026-12-07 (D1–D5). Migração `20261207170351_market_data_init` aplicada só no
  PostgreSQL local (dev e teste); Supabase pendente de autorização
- Data: 2026-12-07
- Arquivos: [`0001-market-data-schema.prisma`](0001-market-data-schema.prisma) (models) e
  [`0001-market-data-schema.sql`](0001-market-data-schema.sql) (SQL exato que a migração executaria)

## 1. Decisões que preciso que você aprove

| #   | Decisão                                              | Recomendação                                                         |
| --- | ---------------------------------------------------- | -------------------------------------------------------------------- |
| D1  | Onde ficam as tabelas / exposição no Data API        | Schema dedicado `cryptoradar` **e** Data API desligado (ver §2)      |
| D2  | Tabelas e colunas                                    | Conforme §3                                                          |
| D3  | Janelas de retenção no plano Free                    | Conforme §4 (configuráveis)                                          |
| D4  | Critérios do universo de 50 moedas                   | Conforme §5                                                          |
| D5  | Pares cujo perpétuo tem outro símbolo (ex.: `1000…`) | Excluir por padrão; incluir só com alias explícito aprovado por você |

## 2. Data API do Supabase (D1)

Fatos da documentação oficial do Supabase (consultada em 2026-12-07):

- O schema `public` é exposto automaticamente pelo Data API (REST/GraphQL).
- Em projetos existentes, tabelas criadas em `public` recebem automaticamente `SELECT/INSERT/UPDATE/DELETE`
  para `anon` e `authenticated`: ficam acessíveis pela chave pública no momento em que são criadas, se o RLS
  não estiver ativo.
- Um schema próprio só é exposto se for adicionado em "Exposed schemas" **e** receber `GRANT` para esses papéis.
- O Data API pode ser desligado em _Integrations → Data API → Enable Data API_. Desligado, nenhum endpoint
  gerado responde, independentemente de grants e RLS.

O CryptoRadar não usa o Data API: todo acesso passa pela nossa API (Hono) com o usuário `prisma`.
Recomendação, em três camadas:

1. Todas as tabelas no schema **`cryptoradar`** (nunca em `public`).
2. A migração inclui um `REVOKE` defensivo de `anon`/`authenticated` nesse schema (sem efeito no Postgres local).
3. **Você desliga o Data API no painel** (ação manual sua; não tenho acesso ao painel e não pedirei credenciais).

Alternativa (não recomendada): manter em `public` e habilitar RLS em todas as tabelas. Funciona, mas qualquer
tabela criada sem RLS fica exposta, e o painel/lints do Supabase passam a exigir políticas que não usamos.

## 3. Tabelas (D2)

Convenções: schema `cryptoradar`; preços e volumes `NUMERIC(38,18)` (exato, sem float); tempo `timestamptz(3)` em
UTC; chaves naturais compostas (idempotência: reprocessar a mesma janela não duplica nada); `ON DELETE RESTRICT`
em todas as FKs (nada some em cascata).

| Tabela               | Chave                                       | Conteúdo                                                                              |
| -------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------- |
| `instrument`         | `id`; único `(market, symbol)`              | Par por mercado, status, `tickSize`/`stepSize` (dos filtros, nunca `pricePrecision`)  |
| `universe_snapshot`  | `id`                                        | Cada seleção: critérios, exclusões com motivo, quantidade elegível; no máximo 1 ativo |
| `universe_member`    | `(snapshot_id, rank)`                       | Par Spot + perpétuo + volume mediano usado no ranking                                 |
| `candle`             | `(instrument_id, interval, open_time)`      | Só candles **fechados**; origem (REST/WS) e `ingested_at`                             |
| `funding_rate`       | `(instrument_id, funding_time)`             | Histórico de funding                                                                  |
| `open_interest_stat` | `(instrument_id, period, period_end)`       | OI agregado (Binance guarda só 30 dias → coleta contínua)                             |
| `long_short_ratio`   | `(instrument_id, kind, period, period_end)` | Razão global por contas e top traders por posição (30 dias na Binance)                |
| `liquidation_bucket` | `(instrument_id, bucket_start, side)`       | Agregado **por hora** do stream de liquidações — é **amostra**, não total             |
| `data_gap`           | `id`                                        | Lacunas detectadas (OPEN/FILLED/UNFILLABLE). Nunca preenchidas com dado inventado     |
| `ingestion_run`      | `id`                                        | Auditoria de cada execução de coleta (status, itens, classe do erro)                  |
| `worker_heartbeat`   | `worker_id`                                 | Saúde do worker                                                                       |

Restrições adicionais em SQL (Prisma não as gera): `CHECK` de integridade do candle (`high ≥ low`, `open`/`close`
dentro de `[low, high]`, volumes do taker ≤ totais, valores não negativos), intervalo válido em `data_gap`,
índice único parcial para um único universo ativo. Validado localmente: o banco rejeita um candle com
`high < low`.

Fora desta proposta (fases seguintes, com proposta própria): análises e scores (`analysis_run`, `analysis`,
`indicator_snapshot`, `ai_interpretation`) na Fase 2/4; tabelas do Better Auth e favoritos na Fase 5.

## 4. Tamanho e retenção no plano Free (D3)

Medição real de bytes por linha (heap + índices), feita em um banco local temporário com **100–200 mil linhas
sintéticas** por tabela, apagado em seguida:

| Tabela               | Bytes/linha |
| -------------------- | ----------- |
| `candle`             | ~166        |
| `open_interest_stat` | ~109        |
| `long_short_ratio`   | ~126        |
| `funding_rate`       | ~100        |
| `liquidation_bucket` | ~134        |

Estimativa em regime (50 moedas × Spot + USDⓈ-M = 100 séries de candles):

| Série                      | Retenção proposta | Linhas    | Tamanho     |
| -------------------------- | ----------------- | --------- | ----------- |
| Candles 15m                | 30 dias           | 288.000   | ~46 MB      |
| Candles 1h                 | 90 dias           | 216.000   | ~34 MB      |
| Candles 4h                 | 1 ano             | 219.000   | ~35 MB      |
| Candles 1d                 | 3 anos            | 109.500   | ~17 MB      |
| Candles 1w                 | histórico inteiro | ≤ 42.000  | ~7 MB       |
| Open interest (1h)         | 180 dias          | 216.000   | ~24 MB      |
| Long/short (2 tipos, 1h)   | 180 dias          | 432.000   | ~54 MB      |
| Funding (8h)               | 3 anos            | ≤ 164.000 | ~16 MB      |
| Liquidações (1h, 2 lados)  | 90 dias           | ≤ 216.000 | ≤ 29 MB     |
| **Total dados de mercado** |                   |           | **~262 MB** |

Somando ~40–60 MB que o próprio Supabase ocupa e uma margem de ~15% para bloat de índices/atualizações,
ficamos em **~360 MB de 500 MB (~72%)** antes do histórico de análises (Fase 2), que é o dado mais valioso
e insubstituível. Por isso:

- As janelas são **configuráveis** por variável de ambiente; no plano pago basta ampliá-las.
- O worker mede `pg_database_size` e alerta em **70%** e **85%**; em read-only, para de gravar mercado e preserva
  a capacidade para o essencial.
- Prioridade de retenção: análises > métricas de Futures (a Binance apaga após 30 dias) > candles (a Binance
  mantém e podemos recarregar).
- O expurgo apaga apenas dados mais antigos que a janela, em lotes, e registra cada execução em `ingestion_run`.

## 5. Universo (D4)

Implementado como função pura em `packages/binance/src/universe/select.ts` (testada). Critérios padrão:

1. Par Spot cotado em **USDT**, status `TRADING` e negociação Spot permitida.
2. Existe **perpétuo USDⓈ-M** com o **mesmo símbolo**, `TRADING`, há pelo menos **90 dias** (`onboardDate`).
3. Ativo base fora da lista de exclusão: stablecoins (USDC, FDUSD, TUSD, DAI…), moedas fiduciárias (EUR, BRL, TRY…)
   e tokens lastreados em ouro (PAXG, XAUT). A lista é editável.
4. Pelo menos **365 dias** de histórico Spot diário (exigido pelo Position Trade em 1w).
5. Os **30 candles diários fechados** completos da janela (sem lacunas).
6. Ranking pela **mediana** do volume diário em USDT dos últimos 30 dias (resistente a picos); empate pelo símbolo.
7. As 50 primeiras entram; todas as demais ficam registradas com o motivo (`BELOW_CUTOFF`, `NO_PERPETUAL`, …).

Tokens alavancados (UP/DOWN) caem automaticamente no critério 2, porque não têm perpétuo. Contratos com
multiplicador no símbolo (`1000…USDT`) não são associados por adivinhação (D5).

A seleção real depende de acesso de rede à Binance, ainda bloqueado neste ambiente.

## 6. Após a aprovação

1. Mover os models para `packages/db/prisma/schema.prisma` (+ `schemas = ["cryptoradar"]`).
2. Gerar a migração inicial com `prisma migrate dev --create-only` no Postgres **local**, anexar os complementos SQL,
   revisar o arquivo e aplicar localmente com testes de integração.
3. Aplicar no Supabase somente com sua autorização explícita (`prisma migrate deploy` via `DIRECT_URL`).
   A migração apenas cria objetos; não apaga nem altera nada existente.
