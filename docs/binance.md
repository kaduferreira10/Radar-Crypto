# Integração com a Binance (`packages/binance`)

Somente **dados públicos de mercado**. O pacote não tem rotas de conta, não assina requisições e não aceita
chaves de API.

## Fontes

Como `developers.binance.com` não está acessível neste ambiente, os formatos foram extraídos dos **SDKs oficiais
da Binance publicados no npm** (lidos, não instalados no projeto):

- `@binance/spot` 35.0.2, `@binance/derivatives-trading-usds-futures` 39.0.8, `@binance/common` 2.5.7
- `@binance/connector` 3.6.1 (conector oficial legado)
- Documentação oficial da API Spot no GitHub da Binance (`binance/binance-spot-api-docs`: `rest-api.md`,
  `web-socket-streams.md`), lida em 2026-12-07. O site `developers.binance.com` não renderiza sem JavaScript.
- Verificação com dados reais (2026-12-07) via `src/scripts/smoke-spot.ts`: Spot REST e WebSocket

| Item                                 | Valor                                                                               | Status                                                          |
| ------------------------------------ | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| REST Spot (dados de mercado)         | `https://data-api.binance.vision`                                                   | confirmado                                                      |
| REST USDⓈ-M                          | `https://fapi.binance.com`                                                          | confirmado                                                      |
| WS Spot (só dados de mercado)        | `wss://data-stream.binance.vision/stream?streams=…`                                 | confirmado (doc. + real)                                        |
| WS USDⓈ-M (kline, liquidação)        | `wss://fstream.binance.com/market/stream?streams=…`                                 | confirmado                                                      |
| Paths REST                           | `/api/v3/*`, `/fapi/v1/*`, `/futures/data/*`                                        | confirmado                                                      |
| Pesos (klines, exchangeInfo, ticker) | ver `src/endpoints.ts`                                                              | confirmado                                                      |
| Klines Spot `limit`                  | padrão 500, máximo 1000                                                             | confirmado (doc.)                                               |
| Klines USDⓈ-M `limit` máximo         | não informado; usamos 499 (peso 2)                                                  | **pendente**                                                    |
| Ordem das colunas da kline REST      | open time, OHLC, volume, close time, quote volume, trades, taker base/quote, ignore | confirmado (doc. Spot + 25 candles reais)                       |
| `limit` máximo de `/futures/data/*`  | não informado; limitamos a 500                                                      | **pendente**                                                    |
| Âncora do candle semanal             | segunda-feira 00:00 UTC (observado em dados reais)                                  | observado; alinhamento do `1w` ainda não é verificado no código |
| REQUEST_WEIGHT Spot                  | 6000/min (lido de `exchangeInfo.rateLimits`)                                        | confirmado (real)                                               |
| Streams por conexão                  | até 1024; conexão válida por 24 h; ping a cada 20 s                                 | confirmado (doc.)                                               |

### Como os dados são protegidos (inclusive contra itens ainda pendentes)

A ordem das colunas da kline REST não está em fonte oficial acessível aqui. Para não gravar nada errado,
`checkKlineInvariants` rejeita o **lote inteiro** se qualquer candle for incoerente: duração diferente da do
intervalo, `openTime` desalinhado, `high < low`, `open`/`close` fora de `[low, high]`, volumes do taker maiores
que os totais, volume sem negociações. Uma coluna trocada falha nessas regras logo na primeira coleta. Os mesmos
campos chegam nomeados no stream WebSocket (confirmado), o que permite conferir REST contra WS.

## Restrição de região (HTTP 451) — importante

Em 2026-12-07, a partir do ambiente de nuvem de desenvolvimento:

| Host                                    | Resultado                           |
| --------------------------------------- | ----------------------------------- |
| `data-api.binance.vision` (REST)        | ✅ 200                              |
| `data-stream.binance.vision` (WS)       | ✅ 101 (conectado, eventos válidos) |
| `api.binance.com`, `stream.binance.com` | ❌ 451 — "restricted location"      |
| `fapi.binance.com` (USDⓈ-M)             | ❌ 451 — "restricted location"      |

A Binance recusa Futures USDⓈ-M para a região de saída deste ambiente. Consequências:

- Aqui só é possível desenvolver e validar com dados **Spot** reais. Futures continuam cobertos por testes com
  fixtures sintéticas no formato oficial.
- A **seleção do universo** usa só o Spot desde os critérios v2 ([docs/universe.md](universe.md)); o worker a usa desde a etapa 3 da proposta 0007, e o fluxo completo foi validado com dados reais neste ambiente (banco de teste local).
- O worker de produção precisa rodar em infraestrutura numa jurisdição em que a Binance ofereça os serviços usados,
  respeitando os termos de uso da Binance. Não contornamos o bloqueio. O cliente trata o 451 como erro definitivo,
  sem repetição.
- Atrás de proxy HTTP (como neste ambiente), o Node precisa de `NODE_USE_ENV_PROXY=1` para `fetch` e `WebSocket`
  usarem `HTTPS_PROXY`.

## Limites e erros

- Limitador por janela de peso com **folga de 50%** do limite publicado. O limite real vem de
  `exchangeInfo.rateLimits` (`requestWeightPerMinute`) e é sincronizado pelo cabeçalho `X-MBX-USED-WEIGHT-1M`.
- `/futures/data/*` (1000 req/5 min) e `/fapi/v1/fundingRate` (500 req/5 min com `limit ≤ 200`) têm limitadores próprios.
- **429** pausa todas as requisições pelo `Retry-After` e repete. **418** (ban de IP) pausa e **nunca** repete
  automaticamente. **451** (localização bloqueada) e 4xx não são repetidos. 5xx e falhas de rede são repetidos com
  backoff exponencial.
- Resposta fora do formato → `BinanceResponseValidationError`: descartada, nunca "corrigida".

## Dados que exigem cuidado

- `/futures/data/openInterestHist` e as razões long/short guardam **só 30 dias** e **não preenchem lacunas**. Se o
  worker ficar parado mais de 30 dias, o buraco é permanente e é registrado em `data_gap` como `UNFILLABLE`.
- O stream `!forceOrder@arr` envia só a **maior liquidação por símbolo a cada 1 s**. É uma amostra e deve ser
  apresentada como tal.
- Conexões WS são recicladas antes de 24 h (padrão 23 h) e quando ficam 90 s sem mensagens.

## Testes

Todos os testes usam **fixtures sintéticas** (`src/testing/fixtures.ts`), com ativos fictícios (`AAAUSDT`…) e
valores inventados. Elas exercitam só o formato e nunca representam dados reais de mercado. Nenhum teste acessa a rede.
