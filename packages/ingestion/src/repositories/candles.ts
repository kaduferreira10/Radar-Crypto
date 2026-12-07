import { checkKlineInvariants, type Kline } from '@cryptoradar/binance';
import type { Interval } from '@cryptoradar/core';
import type { IngestSource, PrismaClient } from '@cryptoradar/db';
import { toDbInterval } from '../intervals.ts';

export class CandleIntegrityError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(`candles incoerentes: ${issues.slice(0, 3).join('; ')}`);
    this.name = 'CandleIntegrityError';
  }
}

/**
 * Grava somente candles FECHADOS e coerentes. Idempotente: candles já
 * existentes (mesma chave natural) são ignorados, nunca sobrescritos.
 * Devolve quantos foram efetivamente inseridos.
 */
export async function insertClosedCandles(
  db: PrismaClient,
  instrumentId: number,
  interval: Interval,
  klines: readonly Kline[],
  source: IngestSource,
): Promise<number> {
  const closed = klines.filter((k) => k.isClosed);
  const issues = closed.flatMap((k) =>
    checkKlineInvariants(k, interval).map((i) => `${k.openTime}: ${i}`),
  );
  if (issues.length > 0) throw new CandleIntegrityError(issues);
  if (closed.length === 0) return 0;
  const result = await db.candle.createMany({
    data: closed.map((k) => ({
      instrumentId,
      interval: toDbInterval(interval),
      openTime: new Date(k.openTime),
      open: k.open,
      high: k.high,
      low: k.low,
      close: k.close,
      volume: k.volume,
      quoteVolume: k.quoteVolume,
      trades: k.trades,
      takerBuyBaseVolume: k.takerBuyBaseVolume,
      takerBuyQuoteVolume: k.takerBuyQuoteVolume,
      source,
    })),
    skipDuplicates: true,
  });
  return result.count;
}

export async function latestCandleOpenTime(
  db: PrismaClient,
  instrumentId: number,
  interval: Interval,
): Promise<number | undefined> {
  const row = await db.candle.findFirst({
    where: { instrumentId, interval: toDbInterval(interval) },
    orderBy: { openTime: 'desc' },
    select: { openTime: true },
  });
  return row?.openTime.getTime();
}

export async function storedOpenTimes(
  db: PrismaClient,
  instrumentId: number,
  interval: Interval,
  from: number,
  to: number,
): Promise<number[]> {
  const rows = await db.candle.findMany({
    where: {
      instrumentId,
      interval: toDbInterval(interval),
      openTime: { gte: new Date(from), lte: new Date(to) },
    },
    orderBy: { openTime: 'asc' },
    select: { openTime: true },
  });
  return rows.map((r) => r.openTime.getTime());
}
