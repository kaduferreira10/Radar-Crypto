import { z } from 'zod';
import type { Interval } from '@cryptoradar/core';
import { EpochMsSchema, NonNegativeDecimalSchema } from '../decimal.ts';
import { KLINE_LIMITS, SPOT_PATHS, SPOT_WEIGHTS, spotTicker24hrWeight } from '../endpoints.ts';
import { parseRestKlines, type Kline } from '../kline.ts';
import { systemClock, type Clock } from './rate-limiter.ts';
import type { HttpClient } from './http.ts';

export const RateLimitSchema = z.object({
  rateLimitType: z.string(),
  interval: z.string(),
  intervalNum: z.number().int().positive(),
  limit: z.number().int().positive(),
});

const FilterSchema = z.looseObject({ filterType: z.string() });

export const SpotSymbolSchema = z.looseObject({
  symbol: z.string().min(1),
  status: z.string(),
  baseAsset: z.string().min(1),
  quoteAsset: z.string().min(1),
  isSpotTradingAllowed: z.boolean(),
  filters: z.array(FilterSchema),
  permissions: z.array(z.string()).optional(),
  permissionSets: z.array(z.array(z.string())).optional(),
});
export type SpotSymbol = z.infer<typeof SpotSymbolSchema>;

export const SpotExchangeInfoSchema = z.looseObject({
  serverTime: EpochMsSchema,
  rateLimits: z.array(RateLimitSchema),
  symbols: z.array(SpotSymbolSchema),
});
export type SpotExchangeInfo = z.infer<typeof SpotExchangeInfoSchema>;

export const SpotTicker24hrSchema = z.looseObject({
  symbol: z.string(),
  lastPrice: NonNegativeDecimalSchema,
  volume: NonNegativeDecimalSchema,
  quoteVolume: NonNegativeDecimalSchema,
  openTime: EpochMsSchema,
  closeTime: EpochMsSchema,
  count: z.number().int().nonnegative(),
});
export type SpotTicker24hr = z.infer<typeof SpotTicker24hrSchema>;

export interface KlinesRequest {
  symbol: string;
  interval: Interval;
  startTime?: number;
  endTime?: number;
  limit?: number;
}

export interface SpotMarketClient {
  exchangeInfo(): Promise<SpotExchangeInfo>;
  klines(request: KlinesRequest): Promise<Kline[]>;
  ticker24hr(symbols: readonly string[]): Promise<SpotTicker24hr[]>;
}

// Letras/dígitos Unicode: a Binance já listou símbolos com caracteres não latinos.
const SYMBOL_RE = /^[\p{Lu}\p{Lo}\p{N}]{2,40}$/u;

export function assertSymbol(symbol: string): void {
  if (!SYMBOL_RE.test(symbol)) throw new RangeError('símbolo inválido');
}

export function createSpotMarketClient(
  http: HttpClient,
  clock: Clock = systemClock,
): SpotMarketClient {
  return {
    exchangeInfo() {
      return http.get({
        path: SPOT_PATHS.exchangeInfo,
        weight: SPOT_WEIGHTS.exchangeInfo,
        schema: SpotExchangeInfoSchema,
      });
    },

    async klines({ symbol, interval, startTime, endTime, limit = KLINE_LIMITS.spotMax }) {
      assertSymbol(symbol);
      if (!Number.isInteger(limit) || limit < 1 || limit > KLINE_LIMITS.spotMax) {
        throw new RangeError(`limit deve estar entre 1 e ${KLINE_LIMITS.spotMax}`);
      }
      const raw = await http.get({
        path: SPOT_PATHS.klines,
        query: { symbol, interval, startTime, endTime, limit },
        weight: SPOT_WEIGHTS.klines,
        schema: z.unknown(),
      });
      return parseRestKlines(raw, interval, clock.now(), `SPOT ${symbol} ${interval}`);
    },

    async ticker24hr(symbols) {
      if (symbols.length === 0) return [];
      symbols.forEach(assertSymbol);
      return http.get({
        path: SPOT_PATHS.ticker24hr,
        query: { symbols: JSON.stringify(symbols) },
        weight: spotTicker24hrWeight(symbols.length),
        schema: z.array(SpotTicker24hrSchema),
      });
    },
  };
}
