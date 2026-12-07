import type { Interval } from '@cryptoradar/core';
import type { GapStatus, PrismaClient } from '@cryptoradar/db';
import { fromDbInterval, toDbInterval } from '../intervals.ts';

export interface GapInput {
  instrumentId: number;
  series: 'candle' | 'open_interest' | 'long_short_global' | 'long_short_top' | 'funding';
  interval?: Interval;
  from: number;
  to: number;
  status?: GapStatus;
  reason?: string;
}

/** Registra uma lacuna se ainda não houver registro idêntico. Devolve true se criou. */
export async function recordGap(db: PrismaClient, gap: GapInput): Promise<boolean> {
  const key = {
    instrumentId: gap.instrumentId,
    series: gap.series,
    interval: gap.interval ? toDbInterval(gap.interval) : null,
    fromTime: new Date(gap.from),
    toTime: new Date(gap.to),
  };
  const existing = await db.dataGap.findFirst({ where: key, select: { id: true } });
  if (existing) return false;
  await db.dataGap.create({
    data: {
      ...key,
      status: gap.status ?? 'OPEN',
      ...(gap.reason ? { reason: gap.reason.slice(0, 200) } : {}),
      ...(gap.status && gap.status !== 'OPEN' ? { resolvedAt: new Date() } : {}),
    },
  });
  return true;
}

export interface OpenGap {
  id: bigint;
  instrumentId: number;
  interval: Interval;
  from: number;
  to: number;
}

export async function openCandleGaps(db: PrismaClient, limit = 500): Promise<OpenGap[]> {
  const rows = await db.dataGap.findMany({
    where: { status: 'OPEN', series: 'candle', interval: { not: null } },
    orderBy: { detectedAt: 'asc' },
    take: limit,
  });
  return rows.map((r) => ({
    id: r.id,
    instrumentId: r.instrumentId,
    interval: fromDbInterval(r.interval!),
    from: r.fromTime.getTime(),
    to: r.toTime.getTime(),
  }));
}

export async function resolveGap(
  db: PrismaClient,
  id: bigint,
  status: Exclude<GapStatus, 'OPEN'>,
  reason?: string,
): Promise<void> {
  await db.dataGap.update({
    where: { id },
    data: { status, resolvedAt: new Date(), ...(reason ? { reason: reason.slice(0, 200) } : {}) },
  });
}
