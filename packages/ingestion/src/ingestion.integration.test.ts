import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { LiquidationStreamEvent } from '@cryptoradar/binance';
import { describeDatabaseUrl } from '@cryptoradar/config';
import { createPrismaClient } from '@cryptoradar/db';
import { insertClosedCandles, CandleIntegrityError } from './repositories/candles.ts';
import { withIngestionRun } from './repositories/runs.ts';
import { applyRetention } from './repositories/maintenance.ts';
import { DEFAULT_RETENTION, DAY_MS } from './retention.ts';
import { backfillCandles } from './services/backfill-candles.ts';
import { repairCandleGaps, scanCandleGaps } from './services/gap-repair.ts';
import { createLiquidationAggregator } from './services/liquidation-aggregator.ts';
import { createRealtimeCandleHandler } from './services/realtime-candles.ts';
import { syntheticCandleSource, syntheticKline } from './testing/synthetic.ts';

// Dados SINTÉTICOS (ativo fictício AAAUSDT, valores inventados).

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL não definida: veja docs/development.md');
if (describeDatabaseUrl(url).kind !== 'local') throw new Error('TEST_DATABASE_URL deve ser local');

const db = createPrismaClient({ databaseUrl: url });
afterAll(() => db.$disconnect());

const H = 3_600_000;
const T0 = Date.UTC(2026, 0, 1);
let instrumentId = 0;
const target = () => ({ instrumentId, symbol: 'AAAUSDT', market: 'SPOT' as const });

beforeEach(async () => {
  await db.$executeRawUnsafe(`
    TRUNCATE cryptoradar.analysis, cryptoradar.analysis_run, cryptoradar.engine_config, cryptoradar.universe_member, cryptoradar.universe_snapshot, cryptoradar.candle,
      cryptoradar.funding_rate, cryptoradar.open_interest_stat, cryptoradar.long_short_ratio,
      cryptoradar.liquidation_bucket, cryptoradar.data_gap, cryptoradar.ingestion_run,
      cryptoradar.worker_heartbeat, cryptoradar.instrument RESTART IDENTITY`);
  const row = await db.instrument.create({
    data: {
      market: 'SPOT',
      symbol: 'AAAUSDT',
      baseAsset: 'AAA',
      quoteAsset: 'USDT',
      status: 'TRADING',
      lastSyncedAt: new Date(T0),
    },
  });
  instrumentId = row.id;
});

const countCandles = () => db.candle.count({ where: { instrumentId, interval: 'H1' } });

describe('backfill de candles', () => {
  it('pagina, grava só fechados e é retomável sem duplicar', async () => {
    const now = T0 + 10 * DAY_MS + 30 * 60_000; // meio de uma hora
    const source = syntheticCandleSource({ interval: '1h', from: T0, until: now });
    const opts = {
      db,
      source,
      target: target(),
      interval: '1h' as const,
      now,
      retentionDays: 10,
      pageLimit: 100,
    };

    const first = await backfillCandles(opts);
    // Janela começa no 1º candle >= corte (T0+00:30 → T0+01:00): 239 horas fechadas.
    expect(first.inserted).toBe(239);
    expect(first.pages).toBe(3);
    expect(await countCandles()).toBe(239);

    const again = await backfillCandles(opts);
    expect(again.inserted).toBe(0);
    expect(await countCandles()).toBe(239);

    const laterNow = now + 2 * H;
    const later = await backfillCandles({
      ...opts,
      now: laterNow,
      source: syntheticCandleSource({ interval: '1h', from: T0, until: laterNow }),
    });
    expect(later.inserted).toBe(2);
  });

  it('registra como UNFILLABLE buracos que a própria fonte tem', async () => {
    const now = T0 + DAY_MS;
    const missing = new Set([T0 + 5 * H, T0 + 6 * H]);
    const source = syntheticCandleSource({ interval: '1h', from: T0, until: now, missing });
    await backfillCandles({
      db,
      source,
      target: target(),
      interval: '1h',
      now,
      retentionDays: 1,
      pageLimit: 3,
    });
    const gaps = await db.dataGap.findMany();
    expect(gaps).toHaveLength(1);
    expect(gaps[0]).toMatchObject({
      status: 'UNFILLABLE',
      fromTime: new Date(T0 + 5 * H),
      toTime: new Date(T0 + 6 * H),
    });
    expect(await countCandles()).toBe(22);
  });

  it('rejeita lote com candle inconsistente sem gravar nada', async () => {
    const bad = { ...syntheticKline(T0 + H, '1h'), high: '1.00000000' };
    await expect(
      insertClosedCandles(db, instrumentId, '1h', [syntheticKline(T0, '1h'), bad], 'REST'),
    ).rejects.toBeInstanceOf(CandleIntegrityError);
    expect(await countCandles()).toBe(0);
  });
});

describe('lacunas', () => {
  it('detecta buraco na série gravada e preenche pela fonte', async () => {
    const now = T0 + DAY_MS;
    const all = Array.from({ length: 24 }, (_, i) => syntheticKline(T0 + i * H, '1h'));
    await insertClosedCandles(
      db,
      instrumentId,
      '1h',
      all.filter((_, i) => i < 8 || i > 11),
      'REST',
    );

    expect(
      await scanCandleGaps({ db, target: target(), interval: '1h', now, retentionDays: 1 }),
    ).toBe(1);
    expect(
      await scanCandleGaps({ db, target: target(), interval: '1h', now, retentionDays: 1 }),
    ).toBe(0); // dedup

    const source = syntheticCandleSource({ interval: '1h', from: T0, until: now });
    const result = await repairCandleGaps({
      db,
      sourceFor: () => source,
      instruments: new Map([[instrumentId, target()]]),
      pageLimit: 1000,
    });
    expect(result).toEqual({ filled: 1, unfillable: 0, deferred: 0 });
    expect(await countCandles()).toBe(24);
    expect((await db.dataGap.findFirstOrThrow()).status).toBe('FILLED');
  });

  it('marca UNFILLABLE quando a fonte também não tem o período', async () => {
    const now = T0 + DAY_MS;
    const all = Array.from({ length: 24 }, (_, i) => syntheticKline(T0 + i * H, '1h'));
    await insertClosedCandles(
      db,
      instrumentId,
      '1h',
      all.filter((_, i) => i !== 3),
      'REST',
    );
    await scanCandleGaps({ db, target: target(), interval: '1h', now, retentionDays: 1 });
    const source = syntheticCandleSource({
      interval: '1h',
      from: T0,
      until: now,
      missing: new Set([T0 + 3 * H]),
    });
    const result = await repairCandleGaps({
      db,
      sourceFor: () => source,
      instruments: new Map([[instrumentId, target()]]),
      pageLimit: 1000,
    });
    expect(result.unfillable).toBe(1);
  });
});

describe('tempo real', () => {
  it('grava apenas candles fechados, com source WEBSOCKET, sem duplicar o REST', async () => {
    const handle = createRealtimeCandleHandler({
      db,
      market: 'SPOT',
      instrumentIdFor: () => instrumentId,
    });
    const event = (isClosed: boolean) => ({
      type: 'kline' as const,
      stream: 'aaausdt@kline_1h',
      eventTime: T0 + H,
      symbol: 'AAAUSDT',
      interval: '1h' as const,
      kline: syntheticKline(T0, '1h', isClosed),
    });
    expect(await handle(event(false))).toBe(0);
    expect(await handle(event(true))).toBe(1);
    expect(await handle(event(true))).toBe(0);
    expect((await db.candle.findFirstOrThrow()).source).toBe('WEBSOCKET');
  });
});

describe('liquidações', () => {
  it('agrega por hora e lado com aritmética exata e soma flushes', async () => {
    const usdm = await db.instrument.create({
      data: {
        market: 'USDM',
        symbol: 'AAAUSDT',
        baseAsset: 'AAA',
        quoteAsset: 'USDT',
        status: 'TRADING',
        lastSyncedAt: new Date(T0),
      },
    });
    const agg = createLiquidationAggregator({
      db,
      instrumentIdFor: (s) => (s === 'AAAUSDT' ? usdm.id : undefined),
    });
    const ev = (price: string, qty: string, t: number): LiquidationStreamEvent => ({
      type: 'liquidation',
      stream: '!forceOrder@arr',
      eventTime: t,
      symbol: 'AAAUSDT',
      side: 'SELL',
      status: 'FILLED',
      price,
      averagePrice: price,
      originalQuantity: qty,
      filledAccumulatedQuantity: qty,
      tradeTime: t,
    });
    agg.add(ev('0.1', '3', T0 + 1));
    agg.add(ev('0.2', '0.5', T0 + 2));
    expect(agg.add({ ...ev('1', '1', T0), symbol: 'ZZZUSDT' })).toBe(false);
    expect(await agg.flush()).toBe(1);
    agg.add(ev('1.5', '2', T0 + 3));
    await agg.flush();
    const bucket = await db.liquidationBucket.findFirstOrThrow();
    expect(bucket.eventCount).toBe(3);
    expect(bucket.sumQuantity.toFixed()).toBe('5.5');
    expect(bucket.sumNotional.toFixed()).toBe('3.4'); // 0.3 + 0.1 + 3 (sem erro de ponto flutuante)
    expect(bucket.maxNotional.toFixed()).toBe('3');
  });
});

describe('retenção e auditoria', () => {
  it('apaga só o que está fora da janela e preserva 1w', async () => {
    const now = T0 + 100 * DAY_MS;
    await insertClosedCandles(
      db,
      instrumentId,
      '1h',
      [syntheticKline(T0, '1h'), syntheticKline(now - 2 * DAY_MS, '1h')],
      'REST',
    );
    await insertClosedCandles(
      db,
      instrumentId,
      '1w',
      [syntheticKline(Date.UTC(2025, 11, 29), '1w')],
      'REST',
    );
    const deleted = await applyRetention(db, DEFAULT_RETENTION, now);
    expect(deleted.candle_1h).toBe(1);
    expect(await countCandles()).toBe(1);
    expect(await db.candle.count({ where: { interval: 'W1' } })).toBe(1);
  });

  it('registra execução com sucesso e falha (só o nome do erro)', async () => {
    await withIngestionRun(db, 'teste', async () => ({ itemsWritten: 3 }));
    class SegredoError extends Error {
      override name = 'SegredoError';
    }
    await expect(
      withIngestionRun(db, 'teste', async () => {
        throw new SegredoError('token=abc');
      }),
    ).rejects.toThrow();
    const runs = await db.ingestionRun.findMany({ orderBy: { id: 'asc' } });
    expect(runs.map((r) => r.status)).toEqual(['SUCCEEDED', 'FAILED']);
    expect(runs[1]?.errorCode).toBe('SegredoError');
    expect(
      JSON.stringify(runs, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v)),
    ).not.toContain('token=abc');
  });
});
