import type { Kline, KlinesRequest } from '@cryptoradar/binance';
import { INTERVAL_MS, type Interval, type Market } from '@cryptoradar/core';
import type { PrismaClient } from '@cryptoradar/db';
import { findMissingRanges } from '../gaps.ts';
import { alignDown, alignUp } from '../intervals.ts';
import { insertClosedCandles, latestCandleOpenTime } from '../repositories/candles.ts';
import { recordGap } from '../repositories/gaps.ts';
import { DAY_MS } from '../retention.ts';

/** Qualquer cliente com `klines` (Spot ou USDⓈ-M). */
export interface CandleSource {
  klines(request: KlinesRequest): Promise<Kline[]>;
}

export interface CandleTarget {
  instrumentId: number;
  symbol: string;
  market: Market;
}

export interface BackfillOptions {
  db: PrismaClient;
  source: CandleSource;
  target: CandleTarget;
  interval: Interval;
  now: number;
  /** Janela de retenção em dias; null = histórico completo. */
  retentionDays: number | null;
  pageLimit: number;
  maxPages?: number;
}

export interface BackfillResult {
  inserted: number;
  pages: number;
  /** Períodos que a própria Binance não tem (registrados como UNFILLABLE). */
  sourceGaps: number;
}

/** openTime do último candle já fechado em `now`. */
export function lastClosedOpenTime(now: number, interval: Interval): number {
  return alignDown(now, interval) - INTERVAL_MS[interval];
}

/**
 * Busca da Binance os candles fechados que faltam desde o último gravado (ou
 * desde o início da janela de retenção) até agora, página por página.
 * Retomável: usa o banco como cursor. Saltos na resposta da Binance são
 * registrados como lacunas UNFILLABLE (a fonte não tem o dado).
 */
export async function backfillCandles(options: BackfillOptions): Promise<BackfillResult> {
  const { db, source, target, interval, now, pageLimit } = options;
  const step = INTERVAL_MS[interval];
  const lastClosed = lastClosedOpenTime(now, interval);
  const lastStored = await latestCandleOpenTime(db, target.instrumentId, interval);
  let cursor =
    lastStored !== undefined
      ? lastStored + step
      : options.retentionDays === null
        ? 0
        : alignUp(now - options.retentionDays * DAY_MS, interval);
  let previous = lastStored;
  const result: BackfillResult = { inserted: 0, pages: 0, sourceGaps: 0 };

  while (cursor <= lastClosed && result.pages < (options.maxPages ?? 10_000)) {
    const page = await source.klines({
      symbol: target.symbol,
      interval,
      startTime: cursor,
      limit: pageLimit,
    });
    result.pages++;
    const closed = page.filter((k) => k.isClosed && k.openTime <= lastClosed);
    if (closed.length === 0) break;

    if (previous !== undefined) {
      const ranges = findMissingRanges(
        closed.map((k) => k.openTime),
        step,
        previous + step,
        closed.at(-1)!.openTime,
      );
      for (const range of ranges) {
        const created = await recordGap(db, {
          instrumentId: target.instrumentId,
          series: 'candle',
          interval,
          from: range.from,
          to: range.to,
          status: 'UNFILLABLE',
          reason: 'ausente na resposta da Binance (REST)',
        });
        if (created) result.sourceGaps++;
      }
    }
    result.inserted += await insertClosedCandles(db, target.instrumentId, interval, closed, 'REST');
    previous = closed.at(-1)!.openTime;
    cursor = previous + step;
    if (page.length < pageLimit) break;
  }
  return result;
}
