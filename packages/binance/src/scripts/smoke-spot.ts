/**
 * Verificação manual (rede real, somente leitura): busca poucas klines Spot
 * públicas e passa pelo parser + invariantes. Não grava nada.
 * Uso: NODE_USE_ENV_PROXY=1 pnpm --filter @cryptoradar/binance exec tsx src/scripts/smoke-spot.ts
 * (NODE_USE_ENV_PROXY só é necessário atrás de proxy HTTP, como neste ambiente de nuvem.)
 */
import { BINANCE_BASE_URLS } from '../endpoints.ts';
import { createHttpClient } from '../rest/http.ts';
import { createWindowLimiter, requestWeightPerMinute } from '../rest/rate-limiter.ts';
import { createSpotMarketClient } from '../rest/spot.ts';
import { combinedStreamUrl, klineStreamName, parseStreamMessage } from '../ws/streams.ts';
import { createStreamConnection } from '../ws/connection.ts';
import { checkKlineInvariants } from '../kline.ts';

const out = (line: string) => process.stdout.write(`${line}\n`);

const limiter = createWindowLimiter({ limit: 1000, windowMs: 60_000 });
const http = createHttpClient({
  baseUrl: BINANCE_BASE_URLS.spotMarketData,
  limiter,
  maxRetries: 1,
});
const spot = createSpotMarketClient(http);

const info = await spot.exchangeInfo();
out(
  `exchangeInfo: ${info.symbols.length} símbolos; REQUEST_WEIGHT/min = ${requestWeightPerMinute(info.rateLimits)}`,
);
for (const interval of ['15m', '1h', '4h', '1d', '1w'] as const) {
  const klines = await spot.klines({ symbol: 'BTCUSDT', interval, limit: 5 });
  const closed = klines.filter((k) => k.isClosed).length;
  out(
    `klines BTCUSDT ${interval}: ${klines.length} válidas (${closed} fechadas); última openTime ${new Date(klines.at(-1)!.openTime).toISOString()}`,
  );
}

// WebSocket: espera um evento de kline e confere invariantes.
await new Promise<void>((resolve, reject) => {
  const timer = setTimeout(() => {
    conn.stop();
    reject(new Error('sem evento WS em 20 s'));
  }, 20_000);
  const conn = createStreamConnection({
    url: combinedStreamUrl('SPOT', [klineStreamName('BTCUSDT', '15m')]),
    onStateChange: (state, d) => out(`ws: ${state}${d.reason ? ` (${d.reason})` : ''}`),
    onMessage: (raw) => {
      const event = parseStreamMessage(raw);
      out(`ws evento: ${event.type}`);
      if (event.type === 'kline') {
        const issues = checkKlineInvariants(event.kline, event.interval);
        out(
          `ws kline ${event.symbol} ${event.interval} fechado=${event.kline.isClosed}; invariantes: ${issues.length === 0 ? 'ok' : issues.join(', ')}`,
        );
        clearTimeout(timer);
        conn.stop();
        resolve();
      }
    },
  });
  conn.start();
});
