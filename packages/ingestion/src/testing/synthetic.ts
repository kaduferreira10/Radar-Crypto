/**
 * FONTES SINTÉTICAS — apenas para testes. Valores inventados que exercitam a
 * lógica de ingestão; nunca são dados reais de mercado.
 */
import type { Kline, KlinesRequest } from '@cryptoradar/binance';
import { INTERVAL_MS, type Interval } from '@cryptoradar/core';
import type { CandleSource } from '../services/backfill-candles.ts';

export function syntheticKline(openTime: number, interval: Interval, isClosed = true): Kline {
  return {
    openTime,
    closeTime: openTime + INTERVAL_MS[interval] - 1,
    open: '100.00000000',
    high: '110.00000000',
    low: '95.00000000',
    close: '105.00000000',
    volume: '10.00000000',
    quoteVolume: '1000.00000000',
    trades: 42,
    takerBuyBaseVolume: '4.00000000',
    takerBuyQuoteVolume: '400.00000000',
    isClosed,
  };
}

/**
 * Fonte falsa que "tem" candles de `from` até `until` (exclusive), exceto os
 * openTimes em `missing`. Responde como a Binance: a partir de startTime,
 * até endTime, no máximo `limit` itens.
 */
export function syntheticCandleSource(options: {
  interval: Interval;
  from: number;
  until: number;
  missing?: ReadonlySet<number>;
}): CandleSource & { calls: KlinesRequest[] } {
  const step = INTERVAL_MS[options.interval];
  const calls: KlinesRequest[] = [];
  return {
    calls,
    async klines(request) {
      calls.push(request);
      const out: Kline[] = [];
      const start = Math.max(
        options.from,
        Math.ceil(((request.startTime ?? options.from) - options.from) / step) * step +
          options.from,
      );
      const end = Math.min(request.endTime ?? Infinity, options.until - 1);
      for (let t = start; t <= end && out.length < (request.limit ?? 500); t += step) {
        if (!options.missing?.has(t)) out.push(syntheticKline(t, options.interval));
      }
      return out;
    },
  };
}
