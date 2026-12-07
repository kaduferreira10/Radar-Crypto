import { INTERVAL_MS, type Interval } from '@cryptoradar/core';
import type { PrismaClient } from '@cryptoradar/db';
import type { DerivativesInput, EngineCandle } from '@cryptoradar/engine';
import { toDbInterval } from '@cryptoradar/ingestion';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Pontos de OI/long-short mais velhos que isso não são usados (dados parados). */
const STATS_MAX_AGE = 2 * HOUR;
/** Funding é a cada 8 h na maioria dos perpétuos; acima disso o dado está parado. */
const FUNDING_MAX_AGE = 9 * HOUR;

/** Últimos `limit` candles fechados com openTime <= `upTo`, em ordem cronológica. */
export async function loadCandles(
  db: PrismaClient,
  instrumentId: number,
  interval: Interval,
  upTo: number,
  limit: number,
): Promise<EngineCandle[]> {
  const rows = await db.candle.findMany({
    where: { instrumentId, interval: toDbInterval(interval), openTime: { lte: new Date(upTo) } },
    orderBy: { openTime: 'desc' },
    take: limit,
    select: { openTime: true, open: true, high: true, low: true, close: true, volume: true },
  });
  return rows.reverse().map((r) => ({
    openTime: r.openTime.getTime(),
    open: r.open.toNumber(),
    high: r.high.toNumber(),
    low: r.low.toNumber(),
    close: r.close.toNumber(),
    volume: r.volume.toNumber(),
  }));
}

/** Há lacuna de candle OPEN que se sobrepõe à janela? */
export async function hasOpenCandleGap(
  db: PrismaClient,
  instrumentId: number,
  interval: Interval,
  from: number,
  to: number,
): Promise<boolean> {
  const gap = await db.dataGap.findFirst({
    where: {
      instrumentId,
      series: 'candle',
      interval: toDbInterval(interval),
      status: 'OPEN',
      fromTime: { lte: new Date(to) },
      toTime: { gte: new Date(from) },
    },
    select: { id: true },
  });
  return gap !== null;
}

/**
 * Métricas do perpétuo até `asOf` (fechamento do candle gatilho). Pontos
 * antigos demais ficam null: dado parado não vira evidência.
 */
export async function loadDerivatives(
  db: PrismaClient,
  input: { usdmInstrumentId: number; spotInstrumentId: number; asOf: number },
): Promise<DerivativesInput> {
  const { usdmInstrumentId: id, asOf } = input;
  const at = (t: number) => new Date(t);
  const oiAt = (t: number) =>
    db.openInterestStat.findFirst({
      where: {
        instrumentId: id,
        period: 'H1',
        periodEnd: { lte: at(t), gt: at(t - STATS_MAX_AGE) },
      },
      orderBy: { periodEnd: 'desc' },
      select: { sumOpenInterest: true },
    });
  const closeAt = (t: number) =>
    db.candle.findFirst({
      where: {
        instrumentId: input.spotInstrumentId,
        interval: 'H1',
        openTime: { lte: at(t - HOUR), gt: at(t - 3 * HOUR) },
      },
      orderBy: { openTime: 'desc' },
      select: { close: true },
    });
  const lsr = (kind: 'GLOBAL_ACCOUNT' | 'TOP_TRADER_POSITION') =>
    db.longShortRatio.findFirst({
      where: {
        instrumentId: id,
        kind,
        period: 'H1',
        periodEnd: { lte: at(asOf), gt: at(asOf - STATS_MAX_AGE) },
      },
      orderBy: { periodEnd: 'desc' },
      select: { longShortRatio: true },
    });

  const [oiNow, oi24h, closeNow, close24h, funding, global, top, liquidations] = await Promise.all([
    oiAt(asOf),
    oiAt(asOf - DAY),
    closeAt(asOf),
    closeAt(asOf - DAY),
    db.fundingRate.findMany({
      where: { instrumentId: id, fundingTime: { lte: at(asOf) } },
      orderBy: { fundingTime: 'desc' },
      take: 3,
      select: { fundingRate: true, fundingTime: true },
    }),
    lsr('GLOBAL_ACCOUNT'),
    lsr('TOP_TRADER_POSITION'),
    db.liquidationBucket.groupBy({
      by: ['side'],
      where: { instrumentId: id, bucketStart: { gte: at(asOf - DAY), lt: at(asOf) } },
      _sum: { sumNotional: true },
    }),
  ]);

  const fundingFresh = funding[0] && funding[0].fundingTime.getTime() > asOf - FUNDING_MAX_AGE;
  const sideSum = (side: 'BUY' | 'SELL') =>
    liquidations.find((l) => l.side === side)?._sum.sumNotional?.toNumber() ?? 0;
  return {
    openInterestNow: oiNow?.sumOpenInterest.toNumber() ?? null,
    openInterest24hAgo: oi24h?.sumOpenInterest.toNumber() ?? null,
    priceChange24h:
      closeNow && close24h && !close24h.close.isZero()
        ? closeNow.close.toNumber() / close24h.close.toNumber() - 1
        : null,
    fundingRates: fundingFresh ? funding.map((f) => f.fundingRate.toNumber()).reverse() : [],
    globalLongShortRatio: global?.longShortRatio.toNumber() ?? null,
    topTraderLongShortRatio: top?.longShortRatio.toNumber() ?? null,
    // Ordem SELL liquida posição comprada; BUY liquida posição vendida.
    liquidations24h:
      liquidations.length === 0
        ? null
        : { longNotional: sideSum('SELL'), shortNotional: sideSum('BUY') },
  };
}

export { INTERVAL_MS };
