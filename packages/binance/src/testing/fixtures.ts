/**
 * FIXTURES SINTÉTICAS — apenas para testes.
 *
 * Os valores abaixo foram inventados para exercitar o FORMATO das respostas da
 * Binance (campos e tipos conforme os SDKs oficiais). Não são dados reais de
 * mercado e nunca devem ser usados como tal.
 */
import type { Clock } from '../rest/rate-limiter.ts';
import type { SpotSymbol } from '../rest/spot.ts';
import type { UsdmSymbol } from '../rest/usdm.ts';
import type { Kline } from '../kline.ts';

export const SYNTHETIC_T0 = Date.UTC(2026, 0, 1); // 2026-01-01T00:00:00Z
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

/** Linha REST sintética de 1h (layout: open time, OHLC, volume, close time, ...). */
export function syntheticRestRow(
  openTime: number,
  overrides: Partial<Record<number, unknown>> = {},
) {
  const row: unknown[] = [
    openTime,
    '100.00000000',
    '110.00000000',
    '95.00000000',
    '105.00000000',
    '10.00000000',
    openTime + HOUR_MS - 1,
    '1000.00000000',
    42,
    '4.00000000',
    '400.00000000',
    '0',
  ];
  for (const [index, value] of Object.entries(overrides)) row[Number(index)] = value;
  return row;
}

export function syntheticDailyKline(openTime: number, quoteVolume: string): Kline {
  return {
    openTime,
    closeTime: openTime + DAY_MS - 1,
    open: '1',
    high: '2',
    low: '0.5',
    close: '1.5',
    volume: '100',
    quoteVolume,
    trades: 10,
    takerBuyBaseVolume: '50',
    takerBuyQuoteVolume: '1',
    isClosed: true,
  };
}

export function syntheticSpotSymbol(
  symbol: string,
  baseAsset: string,
  overrides: Partial<SpotSymbol> = {},
): SpotSymbol {
  return {
    symbol,
    status: 'TRADING',
    baseAsset,
    quoteAsset: 'USDT',
    isSpotTradingAllowed: true,
    filters: [{ filterType: 'PRICE_FILTER', tickSize: '0.01' }],
    ...overrides,
  };
}

export function syntheticUsdmSymbol(
  symbol: string,
  baseAsset: string,
  overrides: Partial<UsdmSymbol> = {},
): UsdmSymbol {
  return {
    symbol,
    pair: symbol,
    contractType: 'PERPETUAL',
    onboardDate: SYNTHETIC_T0 - 1000 * DAY_MS,
    status: 'TRADING',
    baseAsset,
    quoteAsset: 'USDT',
    filters: [],
    ...overrides,
  };
}

/** Relógio controlado: sleep avança o tempo instantaneamente. */
export function createFakeClock(
  start = SYNTHETIC_T0,
): Clock & { sleeps: number[]; advance(ms: number): void } {
  let current = start;
  const sleeps: number[] = [];
  return {
    sleeps,
    now: () => current,
    sleep: async (ms) => {
      sleeps.push(ms);
      current += ms;
    },
    advance: (ms) => {
      current += ms;
    },
  };
}
