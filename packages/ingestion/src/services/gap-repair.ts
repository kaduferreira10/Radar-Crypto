import { BinanceError } from '@cryptoradar/binance';
import { INTERVAL_MS, type Interval } from '@cryptoradar/core';
import type { PrismaClient } from '@cryptoradar/db';
import { findMissingRanges } from '../gaps.ts';
import { alignUp } from '../intervals.ts';
import { insertClosedCandles, storedOpenTimes } from '../repositories/candles.ts';
import { openCandleGaps, recordGap, resolveGap } from '../repositories/gaps.ts';
import { DAY_MS } from '../retention.ts';
import { lastClosedOpenTime, type CandleSource, type CandleTarget } from './backfill-candles.ts';

/**
 * Procura buracos na série gravada (dentro da janela de retenção) e os
 * registra como lacunas OPEN. Não busca nada na Binance.
 */
export async function scanCandleGaps(options: {
  db: PrismaClient;
  target: CandleTarget;
  interval: Interval;
  now: number;
  retentionDays: number | null;
}): Promise<number> {
  const { db, target, interval, now } = options;
  const step = INTERVAL_MS[interval];
  const windowStart =
    options.retentionDays === null ? 0 : alignUp(now - options.retentionDays * DAY_MS, interval);
  const to = lastClosedOpenTime(now, interval);
  const times = await storedOpenTimes(db, target.instrumentId, interval, windowStart, to);
  const first = times[0];
  if (first === undefined) return 0; // série vazia: papel do backfill
  let created = 0;
  for (const range of findMissingRanges(times, step, first, to)) {
    if (
      await recordGap(db, {
        instrumentId: target.instrumentId,
        series: 'candle',
        interval,
        from: range.from,
        to: range.to,
      })
    ) {
      created++;
    }
  }
  return created;
}

export interface RepairResult {
  filled: number;
  unfillable: number;
  /** Falhas temporárias: lacuna continua OPEN para a próxima tentativa. */
  deferred: number;
}

/**
 * Tenta preencher lacunas OPEN buscando exatamente o período na Binance.
 * Se depois disso ainda faltar algo, a Binance não tem o dado: UNFILLABLE.
 */
export async function repairCandleGaps(options: {
  db: PrismaClient;
  sourceFor: (market: CandleTarget['market']) => CandleSource | undefined;
  instruments: ReadonlyMap<number, CandleTarget>;
  pageLimit: number;
  limit?: number;
}): Promise<RepairResult> {
  const { db } = options;
  const result: RepairResult = { filled: 0, unfillable: 0, deferred: 0 };
  for (const gap of await openCandleGaps(db, options.limit)) {
    const target = options.instruments.get(gap.instrumentId);
    const source = target ? options.sourceFor(target.market) : undefined;
    if (!target || !source) {
      result.deferred++;
      continue;
    }
    const step = INTERVAL_MS[gap.interval];
    try {
      let cursor = gap.from;
      while (cursor <= gap.to) {
        const page = await source.klines({
          symbol: target.symbol,
          interval: gap.interval,
          startTime: cursor,
          endTime: gap.to + step - 1,
          limit: options.pageLimit,
        });
        await insertClosedCandles(db, target.instrumentId, gap.interval, page, 'REST');
        const last = page.at(-1);
        if (!last || page.length < options.pageLimit) break;
        cursor = last.openTime + step;
      }
      const times = await storedOpenTimes(db, target.instrumentId, gap.interval, gap.from, gap.to);
      const remaining = findMissingRanges(times, step, gap.from, gap.to);
      if (remaining.length === 0) {
        await resolveGap(db, gap.id, 'FILLED');
        result.filled++;
      } else {
        await resolveGap(db, gap.id, 'UNFILLABLE', 'Binance não retornou todo o período');
        result.unfillable++;
      }
    } catch (error) {
      if (error instanceof BinanceError && error.retryable) {
        result.deferred++;
        continue;
      }
      throw error;
    }
  }
  return result;
}
