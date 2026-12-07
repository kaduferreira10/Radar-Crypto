# Integração com a Binance (`packages/binance`)

Somente **dados públicos de mercado**. O pacote não tem rotas de conta, não assina requisições e não aceita
chaves de API.

## Fontes

Como `developers.binance.com` não está acessível neste ambiente, os formatos foram extraídos dos **SDKs oficiais
da Binance publicados no npm** (lidos, não instalados no projeto):

- `@binance/spot` 35.0.2, `@binance/derivatives-trading-usds-futures` 39.0.8, `@binance/common` 2.5.7
- `@binance/connector` 3.6.1 (conector oficial legado; fonte do `limit` máximo de klines Spot)

| Item                                 | Valor                                               | Status       |
| ------------------------------------ | --------------------------------------------------- | ------------ |
| REST Spot (dados de mercado)         | `https://data-api.binance.vision`                   | confirmado   |
| REST USDⓈ-M                          | `https://fapi.binance.com`                          | confirmado   |
| WS Spot                              | `wss://stream.binance.com:9443/stream?streams=…`    | confirmado   |
| WS USDⓈ-M (kline, liquidação)        | `wss://fstream.binance.com/market/stream?streams=…` | confirmado   |
| Paths REST                           | `/api/v3/*`, `/fapi/v1/*`, `/futures/data/*`        | confirmado   |
| Pesos (klines, exchangeInfo, ticker) | ver `src/endpoints.ts`                              | confirmado   |
| Klines Spot `limit`                  | padrão 500, máximo 1000                             | confirmado   |
| Klines USDⓈ-M `limit` máximo         | não informado; usamos 499 (peso 2)                  | **pendente** |
| Ordem das colunas da kline REST      | SDK tipa só `Array<number\|string>`                 | **pendente** |
| `limit` máximo de `/futures/data/*`  | não informado; limitamos a 500                      | **pendente** |
| Âncora do candle semanal             | não verificada (não checamos alinhamento do `1w`)   | **pendente** |

### Como os itens pendentes são protegidos

A ordem das colunas da kline REST não está em fonte oficial acessível aqui. Para não gravar nada errado,
`checkKlineInvariants` rejeita o **lote inteiro** se qualquer candle for incoerente: duração diferente da do
intervalo, `openTime` desalinhado, `high < low`, `open`/`close` fora de `[low, high]`, volumes do taker maiores
que os totais, volume sem negociações. Uma coluna trocada falha nessas regras logo na primeira coleta. Os mesmos
campos chegam nomeados no stream WebSocket (confirmado), o que permite conferir REST contra WS.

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
