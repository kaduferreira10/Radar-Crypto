import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  FundingRate,
  LongShortRatio,
  OpenInterestHist,
  StatsRequest,
  UsdmMarketClient,
} from '@cryptoradar/binance';
import { USDM_STATS_RETENTION_MS } from '@cryptoradar/binance';
import { describeDatabaseUrl } from '@cryptoradar/config';
import { createPrismaClient } from '@cryptoradar/db';
import { collectFuturesMetrics } from './services/futures-metrics.ts';

// Cliente USDⓈ-M FALSO com dados SINTÉTICOS (ativo fictício, valores inventados).
// Futures responde 451 neste ambiente; o formato segue os schemas do pacote binance.

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL não definida');
if (describeDatabaseUrl(url).kind !== 'local') throw new Error('TEST_DATABASE_URL deve ser local');
const db = createPrismaClient({ databaseUrl: url });
afterAll(() => db.$disconnect());

const H = 3_600_000;
const NOW = Date.UTC(2026, 5, 1);

function fakeUsdm(): UsdmMarketClient {
  const statsFrom = NOW - USDM_STATS_RETENTION_MS;
  const hours = (req: StatsRequest) => {
    const out: number[] = [];
    for (
      let t = Math.max(statsFrom, Math.ceil((req.startTime ?? statsFrom) / H) * H);
      t <= NOW && out.length < (req.limit ?? 30);
      t += H
    )
      out.push(t);
    return out;
  };
  const ratio = (req: StatsRequest): LongShortRatio[] =>
    hours(req).map((timestamp) => ({
      symbol: req.symbol,
      longShortRatio: '1.5',
      longAccount: '0.6',
      shortAccount: '0.4',
      timestamp,
    }));
  const notUsed = () => Promise.reject(new Error('não usado'));
  return {
    exchangeInfo: notUsed,
    klines: notUsed,
    premiumIndex: notUsed,
    openInterest: notUsed,
    async fundingRateHistory(req) {
      const out: FundingRate[] = [];
      for (
        let t = Math.ceil((req.startTime ?? 0) / (8 * H)) * 8 * H;
        t <= NOW && out.length < (req.limit ?? 100);
        t += 8 * H
      ) {
        out.push({
          symbol: req.symbol,
          fundingRate: '-0.00010000',
          fundingTime: t,
          markPrice: '100.0',
        });
      }
      return out;
    },
    async openInterestHist(req) {
      return hours(req).map((timestamp): OpenInterestHist => ({
        symbol: req.symbol,
        sumOpenInterest: '10',
        sumOpenInterestValue: '1000',
        timestamp,
      }));
    },
    globalLongShortAccountRatio: async (req) => ratio(req),
    topLongShortPositionRatio: async (req) => ratio(req),
  } as UsdmMarketClient;
}

let instrumentId = 0;
beforeEach(async () => {
  await db.$executeRawUnsafe(`
    TRUNCATE cryptoradar.analysis, cryptoradar.analysis_run, cryptoradar.engine_config, cryptoradar.universe_member, cryptoradar.universe_snapshot, cryptoradar.candle,
      cryptoradar.funding_rate, cryptoradar.open_interest_stat, cryptoradar.long_short_ratio,
      cryptoradar.liquidation_bucket, cryptoradar.data_gap, cryptoradar.ingestion_run,
      cryptoradar.worker_heartbeat, cryptoradar.instrument RESTART IDENTITY`);
  instrumentId = (
    await db.instrument.create({
      data: {
        market: 'USDM',
        symbol: 'AAAUSDT',
        baseAsset: 'AAA',
        quoteAsset: 'USDT',
        status: 'TRADING',
        contractType: 'PERPETUAL',
        lastSyncedAt: new Date(NOW),
      },
    })
  ).id;
});

describe('métricas de Futures', () => {
  it('coleta tudo na primeira vez e nada de novo na segunda', async () => {
    const opts = {
      db,
      usdm: fakeUsdm(),
      instrumentId,
      symbol: 'AAAUSDT',
      now: NOW,
      fundingBackfillDays: 10,
    };
    const first = await collectFuturesMetrics(opts);
    expect(first.funding).toBe(31); // 10 dias a cada 8h, inclusive
    expect(first.openInterest).toBeGreaterThan(700);
    expect(first.globalAccount).toBe(first.openInterest);
    expect(first.topTraderPosition).toBe(first.openInterest);
    const second = await collectFuturesMetrics(opts);
    expect(second).toEqual({
      funding: 0,
      openInterest: 0,
      globalAccount: 0,
      topTraderPosition: 0,
      lostRanges: 0,
    });
    const lsr = await db.longShortRatio.findFirstOrThrow();
    expect(lsr.longShortRatio.toFixed()).toBe('1.5');
  });

  it('registra como UNFILLABLE o trecho que a Binance já descartou (> 30 dias)', async () => {
    await db.openInterestStat.create({
      data: {
        instrumentId,
        period: 'H1',
        periodEnd: new Date(NOW - 40 * 24 * H),
        sumOpenInterest: '1',
        sumOpenInterestValue: '1',
      },
    });
    const result = await collectFuturesMetrics({
      db,
      usdm: fakeUsdm(),
      instrumentId,
      symbol: 'AAAUSDT',
      now: NOW,
      fundingBackfillDays: 1,
    });
    expect(result.lostRanges).toBe(1);
    const gap = await db.dataGap.findFirstOrThrow();
    expect(gap).toMatchObject({ series: 'open_interest', status: 'UNFILLABLE' });
  });
});
