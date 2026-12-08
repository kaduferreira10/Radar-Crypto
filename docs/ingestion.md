# Ingestão de dados de mercado (Fase 1C)

O worker (`apps/worker`) coleta dados públicos da Binance e grava no schema
`cryptoradar`. Ele é somente leitura: não envia ordens e não usa conta nem chave
da Binance. A lógica fica em `packages/ingestion` e os clientes HTTP e WebSocket
em `packages/binance`.

## Fluxo do worker

1. **Saúde do banco.** Se o banco estiver fora, o worker não inicia (fail fast).
2. **Quais ativos coletar**, nesta ordem:
   1. o universo **ativo** registrado no banco (`universe_snapshot`), com os
      instrumentos já gravados: iniciar não depende da Binance responder;
   2. em desenvolvimento, `INGESTION_SYMBOLS`, que é recusado em produção;
   3. sem nenhum dos dois, o job `universe-refresh` faz a **seleção só com Spot**
      ([docs/universe.md](universe.md)), com Futures ligado ou não. Se falhar ou
      for recusada pelas travas, tenta de novo a cada 30 minutos; enquanto isso o
      worker segue só com o heartbeat.
3. **Sincronização dos instrumentos.** Os metadados (tickSize, stepSize, status)
   vêm do `exchangeInfo`, em cada seleção. Com `INGESTION_SYMBOLS`, também na
   inicialização, quando o limite de peso REST é ajustado pelo valor que a
   Binance publica ali.
4. **Backfill inicial em segundo plano.** Cada série começa no último candle
   gravado ou, se estiver vazia, no início da janela de retenção.
5. **WebSocket.** Os streams abrem só depois do backfill. O backfill usa o último
   candle gravado como cursor, e um candle recente vindo do WebSocket faria o
   backfill pular o histórico.
6. **Jobs periódicos.**

| Job                 | Frequência                     | O que faz                                                                                                                                              |
| ------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `catch-up`          | 5 min e a cada reconexão do WS | Busca no REST os candles fechados desde o último gravado. Se a série está em dia, não faz nenhuma requisição.                                          |
| `gap-repair`        | 1 h                            | Procura buracos na série gravada (`data_gap` OPEN) e tenta preencher pela Binance.                                                                     |
| `futures-metrics`   | 1 h (só com Futures)           | Coleta funding, open interest (1h) e long/short em dois tipos: contas globais e posições dos top traders.                                              |
| `liquidation-flush` | 1 min (só com Futures)         | Grava os agregados de liquidação por hora e lado.                                                                                                      |
| `storage-check`     | 1 h                            | Mede o tamanho do banco e alerta em 70% (warn) e 85% (error) do limite.                                                                                |
| `retention`         | 24 h                           | Expurga, em lotes de 5.000 linhas, os dados fora da janela de retenção.                                                                                |
| `analysis`          | 1 min                          | Roda o ciclo devido de cada estratégia, só para os ativos que ainda não têm análise daquele gatilho.                                                   |
| `universe-refresh`  | verifica a cada 5 min          | Seleção inicial e atualização semanal (segundas, 00:30 UTC). Seleciona as duas seções (criptomoedas e ações tokenizadas). Ver "Troca da lista" abaixo. |

### Troca da lista sem parar a coleta

Quando uma seleção nova é gravada (inicial ou semanal):

1. os instrumentos novos passam a fazer parte da coleta REST; quem ficou segue
   normalmente;
2. o backfill traz o histórico das moedas novas;
3. só então os WebSockets são trocados pela lista nova (alguns segundos sem
   stream, cobertos pelo REST e pela varredura de lacunas). Mensagens de moedas
   que saíram passam a ser ignoradas. As lacunas abertas delas continuam sendo
   reparadas;
4. as moedas novas são analisadas **na hora**, no gatilho atual de cada
   estratégia, sem esperar o próximo fechamento.

Seleção recusada pelas travas (menos de 30 elegíveis ou mais da metade saindo):
a lista atual continua valendo, o motivo fica em `ingestion_run`
(`universe:refresh`) e aparece no painel; não há nova tentativa na mesma
semana. Falha de rede ou da Binance: nova tentativa em 30 minutos.

Os jobs não se sobrepõem: se um ciclo ainda está rodando, o seguinte é pulado e
registrado no log. Toda execução fica em `ingestion_run` com status, itens
gravados e detalhes. Em caso de erro, só o **nome** da classe de erro é gravado;
mensagens, payloads e credenciais nunca são.

## Integridade

- **Só candles fechados são gravados.** Candle em formação não é dado auditável.
- **Cada lote passa por `checkKlineInvariants`** (duração, alinhamento,
  high ≥ low, open e close dentro da faixa, taker ≤ total). Se um candle falhar,
  o **lote inteiro** é rejeitado (`CandleIntegrityError`). O banco repete as
  mesmas regras como `CHECK`.
- **Gravação idempotente** por chave natural (`instrument_id, interval, open_time`).
  REST e WebSocket podem trazer o mesmo candle sem duplicar. O campo `source`
  registra quem gravou primeiro.
- **Lacunas nunca são preenchidas com dados inventados.**
  - Um buraco na série gravada vira `data_gap` OPEN. O reparo busca exatamente
    aquele período. Se a Binance devolver tudo, a lacuna vira FILLED.
  - Se a Binance não tiver o período, a lacuna vira **UNFILLABLE** e o motivo é
    registrado.
  - Métricas de Futures mais antigas que os 30 dias guardados pela Binance também
    viram UNFILLABLE.
- **Liquidações vêm do stream `!forceOrder@arr`.** A Binance envia só a **maior**
  liquidação por símbolo a cada segundo, então o agregado é uma **amostra**, não
  o total liquidado no mercado. O notional é preço médio × quantidade executada,
  calculado com aritmética decimal exata (BigInt) e truncado em 18 casas.
- **Bloqueios da Binance não são contornados.** Um bloqueio regional (HTTP 451) ou
  de IP (418) interrompe o job com um log de erro claro. Não há nova tentativa
  nem desvio.

## Validação desta fase

| O quê                                               | Como                                                                         | Resultado                                                                                             |
| --------------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Spot, de ponta a ponta                              | Worker real contra o banco local, `INGESTION_SYMBOLS=BTCUSDT,ETHUSDT`, 4 min | 17.616 candles. 15m com 30 dias × 96 = 2.880 por ativo. 1w completo desde 2017-08-14. Nenhuma lacuna. |
| WebSocket                                           | O candle 15m que fechou durante a execução, comparado com o REST             | OHLC, volume e trades idênticos                                                                       |
| Backfill, lacunas, retenção, auditoria, liquidações | Testes de integração com fonte falsa e dados **sintéticos** rotulados        | ok                                                                                                    |
| Métricas de Futures                                 | Testes de integração com cliente USDⓈ-M **falso** e dados sintéticos         | ok. **Ainda não validado com dados reais:** neste ambiente a Binance responde 451.                    |

## Espaço em disco (Supabase Free = 500 MB)

**Medido:** cerca de 172 bytes por candle, com índices.

**Estimativa em regime** (100 instrumentos: 50 Spot e 50 perpétuos):

| Dado                               | Linhas por instrumento                                       | Total    | Tamanho     |
| ---------------------------------- | ------------------------------------------------------------ | -------- | ----------- |
| Candles, com a retenção padrão     | ~8.800 (15m 30 d, 1h 90 d, 4h 365 d, 1d 1095 d, 1w completo) | ~880 mil | **~150 MB** |
| Métricas de Futures (só perpétuos) | ~16 mil (OI 180 d, long/short 180 d × 2, funding 1095 d)     | ~800 mil | ~100 MB     |

O tamanho por linha das métricas de Futures ainda **não foi medido** (estimado
em ~120 B), porque essa coleta não roda neste ambiente.

**Total esperado: 250–300 MB**, cerca de metade do limite. O `storage-check`
avisa antes de chegar perto. As janelas ficam em
`packages/ingestion/src/retention.ts` (`DEFAULT_RETENTION`), e qualquer mudança
nelas deve ser aprovada.

## Executar localmente

```bash
pnpm db:migrate:local
# Atrás de proxy HTTP (como neste ambiente de nuvem), o Node precisa de NODE_USE_ENV_PROXY=1.
NODE_USE_ENV_PROXY=1 INGESTION_SYMBOLS=BTCUSDT,ETHUSDT pnpm --filter @cryptoradar/worker start
```

## Pendências para produção

- **Onde hospedar o worker.** Precisa respeitar os termos da Binance. Daqui,
  `fapi.binance.com` responde 451. Sem Futures o worker funciona (seleção e
  análises só com Spot), mas sem os fatores de derivativos.
- **Antes da primeira coleta em produção:**
  - validar o fluxo de Futures com dados reais;
  - medir o tamanho real das métricas.
