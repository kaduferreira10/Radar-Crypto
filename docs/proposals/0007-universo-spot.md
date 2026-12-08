# Proposta 0007 — Seleção do universo só com Spot

- Status: **aprovada (U1–U4) em 2026-12-07**. Etapa 1 implementada; etapa 2
  aprovada e implementada em 2026-12-08 (local e, em 2026-12-08, no Supabase); etapa 3 implementada
  em 2026-12-08.
- Critérios detalhados: [docs/universe.md](../universe.md).

## Problema

A seleção automática das 50 moedas exigia perpétuo de Futures, e a lista fixa
(`INGESTION_SYMBOLS`) é recusada em produção. Com Futures desligado ou bloqueado
(HTTP 451), o worker de produção ficaria sem nenhum ativo.

## Decisões aprovadas

- **U1:** seleção só com Spot; Futures opcional, só associado depois.
- **U2:** valores iniciais: volume mediano ≥ US$ 5 mi, ≥ 10 mil negócios/dia,
  365 dias de histórico, histerese até a 60ª posição. Podem mudar após a
  simulação real.
- **U3:** atualização semanal às segundas, 00:30 UTC.
- **U4:** começar pela etapa 1, sem banco.

## Etapas

1. **Seleção + simulação real (feita).** `select.ts` e `collect.ts` com critérios
   v2, travas de sanidade (`assessUniverseChange`) e diferença entre seleções
   (`diffUniverse`), testes, e `scripts/universe-dry-run.ts`. O worker ainda usa
   `requirePerpetual: true` até a etapa 2, então o comportamento em execução não
   mudou.
2. **Banco (feita no local).** Migração `20261208002739_universe_spot_only`, só
   com acréscimos: `universe_member.usdm_instrument_id` opcional; colunas
   `changes` e `method` (com CHECK) em `universe_snapshot`;
   `instrument.first_daily_open_time` (só Spot, com CHECK). `saveUniverseSnapshot`
   grava método, diferença e datas; `knownFirstDailyOpenTimes` lê as datas.
   Para desfazer a coluna opcional é preciso que nenhum membro esteja sem
   perpétuo. Aplicada no Supabase com autorização em 2026-12-08.
3. **Worker (feita).** Seleção só Spot na inicialização (`refreshUniverse` em
   `packages/ingestion`), job `universe-refresh` (segundas, 00:30 UTC; sem
   seleção vigente, nova tentativa a cada 30 min), troca da lista sem parar a
   coleta, análise imediata de moedas novas (`assetsWithoutAnalysis`), início
   sem depender da Binance quando já há seleção, e cartão "Moedas acompanhadas"
   no painel (`GET /admin/universe`). Validada com dados reais do Spot no banco
   de teste local.

## Resultado da simulação real

Ver [docs/universe.md](../universe.md#simulação-com-dados-reais-2026-12-07).
Decidido em 2026-12-08 (critérios v2.1.0): volume mediano mínimo de **US$ 2 mi**
(55 elegíveis em vez de 35) e **ações tokenizadas adiadas**, com proposta própria
obrigatória antes de junho de 2027. Detalhes em
[docs/universe.md](../universe.md#decisões-tomadas-após-a-simulação).
