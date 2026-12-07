import type { UsdmMarketClient } from '@cryptoradar/binance';
import { USDM_STATS_RETENTION_MS } from '@cryptoradar/binance';
import type { PrismaClient } from '@cryptoradar/db';
import {
  futuresCursors,
  insertFundingRates,
  insertLongShortRatios,
  insertOpenInterest,
} from '../repositories/futures-metrics.ts';
import { recordGap } from '../repositories/gaps.ts';
import { DAY_MS } from '../retention.ts';

const HOUR_MS = 3_600_000;
const STATS_PAGE = 500;
const FUNDING_PAGE = 200;

export interface FuturesMetricsResult {
  funding: number;
  openInterest: number;
  globalAccount: number;
  topTraderPosition: number;
  /** Períodos perdidos para sempre (mais antigos que os 30 dias da Binance). */
  lostRanges: number;
}

/**
 * Coleta funding, open interest e razões long/short (período 1h) de um
 * perpétuo, a partir do último ponto gravado. Os endpoints de estatística só
 * guardam 30 dias: se o cursor ficou para trás disso, o trecho perdido é
 * registrado como lacuna UNFILLABLE (nunca inventado).
 */
export async function collectFuturesMetrics(options: {
  db: PrismaClient;
  usdm: UsdmMarketClient;
  instrumentId: number;
  symbol: string;
  now: number;
  fundingBackfillDays: number;
}): Promise<FuturesMetricsResult> {
  const { db, usdm, instrumentId, symbol, now } = options;
  const cursors = await futuresCursors(db, instrumentId);
  const statsFloor = now - USDM_STATS_RETENTION_MS + HOUR_MS; // margem de 1h
  const result: FuturesMetricsResult = {
    funding: 0,
    openInterest: 0,
    globalAccount: 0,
    topTraderPosition: 0,
    lostRanges: 0,
  };

  // Funding (histórico longo disponível).
  let fundingStart =
    cursors.funding !== undefined
      ? cursors.funding + 1
      : now - options.fundingBackfillDays * DAY_MS;
  for (;;) {
    const page = await usdm.fundingRateHistory({
      symbol,
      startTime: fundingStart,
      limit: FUNDING_PAGE,
    });
    result.funding += await insertFundingRates(db, instrumentId, page);
    const last = page.at(-1);
    if (!last || page.length < FUNDING_PAGE) break;
    fundingStart = last.fundingTime + 1;
  }

  const stats = async (
    cursor: number | undefined,
    series: 'open_interest' | 'long_short_global' | 'long_short_top',
    fetch: (startTime: number) => Promise<{ timestamp: number }[]>,
    store: (rows: never[]) => Promise<number>,
  ): Promise<number> => {
    let start = statsFloor;
    if (cursor !== undefined) {
      if (cursor + HOUR_MS < statsFloor) {
        if (
          await recordGap(db, {
            instrumentId,
            series,
            interval: '1h',
            from: cursor + HOUR_MS,
            to: statsFloor - HOUR_MS,
            status: 'UNFILLABLE',
            reason: 'fora dos 30 dias guardados pela Binance',
          })
        ) {
          result.lostRanges++;
        }
      } else {
        start = cursor + 1;
      }
    }
    let written = 0;
    for (;;) {
      const page = await fetch(start);
      written += await store(page as never[]);
      const last = page.at(-1);
      if (!last || page.length < STATS_PAGE) break;
      start = last.timestamp + 1;
    }
    return written;
  };

  result.openInterest = await stats(
    cursors.openInterest,
    'open_interest',
    (startTime) => usdm.openInterestHist({ symbol, period: '1h', startTime, limit: STATS_PAGE }),
    (rows) => insertOpenInterest(db, instrumentId, rows),
  );
  result.globalAccount = await stats(
    cursors.globalAccount,
    'long_short_global',
    (startTime) =>
      usdm.globalLongShortAccountRatio({ symbol, period: '1h', startTime, limit: STATS_PAGE }),
    (rows) => insertLongShortRatios(db, instrumentId, 'GLOBAL_ACCOUNT', rows),
  );
  result.topTraderPosition = await stats(
    cursors.topTraderPosition,
    'long_short_top',
    (startTime) =>
      usdm.topLongShortPositionRatio({ symbol, period: '1h', startTime, limit: STATS_PAGE }),
    (rows) => insertLongShortRatios(db, instrumentId, 'TOP_TRADER_POSITION', rows),
  );
  return result;
}
