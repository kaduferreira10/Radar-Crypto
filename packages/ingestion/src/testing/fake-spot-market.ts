/**
 * MERCADO SPOT FALSO — apenas para testes. Pares, volumes e candles são
 * inventados; servem para exercitar a seleção do universo e a coleta sem
 * acessar a Binance. Nunca são dados reais de mercado.
 */
import type { Kline, KlinesRequest, SpotMarketClient, SpotSymbol } from '@cryptoradar/binance';
import { INTERVAL_MS, type Interval } from '@cryptoradar/core';
import { syntheticKline } from './synthetic.ts';

const DAY_MS = 86_400_000;

export interface FakeCoin {
  base: string;
  /** Volume diário em USDT (igual todos os dias). */
  dailyQuoteVolume: string;
  /** openTime do primeiro candle diário; padrão: 1000 dias antes de `now`. */
  firstDailyOpenTime?: number;
}

/**
 * Cliente Spot falso. Responde ao exchangeInfo com os pares `coins` (cotados em
 * USDT) e aos klines como a Binance: primeiro candle (startTime 0), janela
 * diária da seleção e páginas de qualquer intervalo para o backfill.
 * `coins` pode ser trocado entre chamadas para simular mudanças no mercado.
 */
export function createFakeSpotMarket(options: {
  coins: FakeCoin[];
  now: () => number;
}): SpotMarketClient & { coins: FakeCoin[]; requests: KlinesRequest[] } {
  const requests: KlinesRequest[] = [];
  const market = {
    coins: options.coins,
    requests,
    async exchangeInfo() {
      return {
        serverTime: options.now(),
        rateLimits: [],
        symbols: market.coins.map((c): SpotSymbol => ({
          symbol: `${c.base}USDT`,
          status: 'TRADING',
          baseAsset: c.base,
          quoteAsset: 'USDT',
          isSpotTradingAllowed: true,
          filters: [{ filterType: 'PRICE_FILTER', tickSize: '0.01' }],
        })),
      };
    },
    async klines(request: KlinesRequest): Promise<Kline[]> {
      requests.push(request);
      const coin = market.coins.find((c) => `${c.base}USDT` === request.symbol);
      if (!coin) return [];
      const interval = request.interval as Interval;
      const step = INTERVAL_MS[interval];
      const first = coin.firstDailyOpenTime ?? options.now() - 1000 * DAY_MS;
      const lastClosed = Math.floor(options.now() / step) * step - step;
      const start = Math.max(
        Math.ceil(Math.max(request.startTime ?? first, first) / step) * step,
        first,
      );
      const end = Math.min(request.endTime ?? Infinity, lastClosed);
      const out: Kline[] = [];
      for (let t = start; t <= end && out.length < (request.limit ?? 500); t += step) {
        const k = syntheticKline(t, interval);
        out.push(
          interval === '1d'
            ? {
                ...k,
                quoteVolume: coin.dailyQuoteVolume,
                trades: 50_000,
                close: `${100 + ((t / DAY_MS) % 7)}`,
              }
            : k,
        );
      }
      return out;
    },
    async ticker24hr() {
      return [];
    },
  };
  return market;
}
