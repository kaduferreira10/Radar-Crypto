import type { FundingRate, LongShortRatio, OpenInterestHist } from '@cryptoradar/binance';
import type { LongShortKind, PrismaClient } from '@cryptoradar/db';
import { KlineInterval } from '@cryptoradar/db';

/** Todas as inserções são idempotentes (chave natural; duplicatas ignoradas). */

export async function insertFundingRates(
  db: PrismaClient,
  instrumentId: number,
  rows: readonly FundingRate[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const result = await db.fundingRate.createMany({
    data: rows.map((r) => ({
      instrumentId,
      fundingTime: new Date(r.fundingTime),
      fundingRate: r.fundingRate,
      markPrice: r.markPrice ? r.markPrice : null,
    })),
    skipDuplicates: true,
  });
  return result.count;
}

export async function insertOpenInterest(
  db: PrismaClient,
  instrumentId: number,
  rows: readonly OpenInterestHist[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const result = await db.openInterestStat.createMany({
    data: rows.map((r) => ({
      instrumentId,
      period: KlineInterval.H1,
      periodEnd: new Date(r.timestamp),
      sumOpenInterest: r.sumOpenInterest,
      sumOpenInterestValue: r.sumOpenInterestValue,
    })),
    skipDuplicates: true,
  });
  return result.count;
}

export async function insertLongShortRatios(
  db: PrismaClient,
  instrumentId: number,
  kind: LongShortKind,
  rows: readonly LongShortRatio[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const result = await db.longShortRatio.createMany({
    data: rows.map((r) => ({
      instrumentId,
      kind,
      period: KlineInterval.H1,
      periodEnd: new Date(r.timestamp),
      longShortRatio: r.longShortRatio,
      longAccount: r.longAccount,
      shortAccount: r.shortAccount,
    })),
    skipDuplicates: true,
  });
  return result.count;
}

/** Último instante gravado de cada série (cursor para a próxima coleta). */
export async function futuresCursors(db: PrismaClient, instrumentId: number) {
  const [funding, oi, global, top] = await Promise.all([
    db.fundingRate.findFirst({
      where: { instrumentId },
      orderBy: { fundingTime: 'desc' },
      select: { fundingTime: true },
    }),
    db.openInterestStat.findFirst({
      where: { instrumentId, period: 'H1' },
      orderBy: { periodEnd: 'desc' },
      select: { periodEnd: true },
    }),
    db.longShortRatio.findFirst({
      where: { instrumentId, period: 'H1', kind: 'GLOBAL_ACCOUNT' },
      orderBy: { periodEnd: 'desc' },
      select: { periodEnd: true },
    }),
    db.longShortRatio.findFirst({
      where: { instrumentId, period: 'H1', kind: 'TOP_TRADER_POSITION' },
      orderBy: { periodEnd: 'desc' },
      select: { periodEnd: true },
    }),
  ]);
  return {
    funding: funding?.fundingTime.getTime(),
    openInterest: oi?.periodEnd.getTime(),
    globalAccount: global?.periodEnd.getTime(),
    topTraderPosition: top?.periodEnd.getTime(),
  };
}
