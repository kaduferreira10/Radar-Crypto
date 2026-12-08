import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { describeDatabaseUrl } from '@cryptoradar/config';
import { INTERVAL_MS, type Interval } from '@cryptoradar/core';
import { createPrismaClient } from '@cryptoradar/db';
import { ENGINE_CONFIG } from '@cryptoradar/engine';
import { lastClosedOpenTime, toDbInterval } from '@cryptoradar/ingestion';
import { applyAnalysisRetention } from './retention.ts';
import {
  analyzeAsset,
  assetsWithoutAnalysis,
  cycleDone,
  dueTriggerOpenTime,
  ensureEngineConfig,
  EngineConfigMismatchError,
  runAnalysisCycle,
} from './cycle.ts';

// Dados SINTÉTICOS (ativos fictícios AAAUSDT/BBBUSDT, preços inventados).

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL não definida');
if (describeDatabaseUrl(url).kind !== 'local') throw new Error('TEST_DATABASE_URL deve ser local');
const db = createPrismaClient({ databaseUrl: url });
afterAll(() => db.$disconnect());

const DAY = 86_400_000;
const H4 = INTERVAL_MS['4h'];
/**
 * Gatilho do ciclo Swing: candle de 4h que abre em TRIGGER (as_of = TRIGGER + 4h = 12:00),
 * de propósito NÃO alinhado ao dia: o último 1d fechado é o de 00:00 de 31/05.
 */
const TRIGGER = Date.UTC(2026, 5, 1, 8);
const AS_OF = TRIGGER + H4;

async function instrument(symbol: string, market: 'SPOT' | 'USDM' = 'SPOT') {
  const row = await db.instrument.create({
    data: {
      market,
      symbol,
      baseAsset: symbol.slice(0, 3),
      quoteAsset: 'USDT',
      status: 'TRADING',
      lastSyncedAt: new Date(AS_OF),
    },
  });
  return row.id;
}

/** Série de alta com oscilação, terminando no último candle fechado antes de AS_OF. */
async function candles(instrumentId: number, interval: Interval, n: number) {
  const step = INTERVAL_MS[interval];
  const lastOpen = lastClosedOpenTime(AS_OF, interval);
  const data = Array.from({ length: n }, (_, k) => {
    const i = k;
    const price = (j: number) => 100 * 1.002 ** j * (1 + 0.01 * Math.sin(j / 3));
    const close = price(i);
    const open = i === 0 ? close : price(i - 1);
    return {
      instrumentId,
      interval: toDbInterval(interval),
      openTime: new Date(lastOpen - (n - 1 - k) * step),
      open: open.toFixed(8),
      high: (Math.max(open, close) * 1.002).toFixed(8),
      low: (Math.min(open, close) * 0.998).toFixed(8),
      close: close.toFixed(8),
      volume: '100',
      quoteVolume: '10000',
      trades: 10,
      takerBuyBaseVolume: '50',
      takerBuyQuoteVolume: '5000',
      source: 'REST' as const,
    };
  });
  await db.candle.createMany({ data });
}

beforeEach(async () => {
  await db.$executeRawUnsafe(`
    TRUNCATE cryptoradar.analysis, cryptoradar.analysis_run, cryptoradar.engine_config,
      cryptoradar.universe_member, cryptoradar.universe_snapshot, cryptoradar.candle,
      cryptoradar.funding_rate, cryptoradar.open_interest_stat, cryptoradar.long_short_ratio,
      cryptoradar.liquidation_bucket, cryptoradar.data_gap, cryptoradar.ingestion_run,
      cryptoradar.worker_heartbeat, cryptoradar.instrument RESTART IDENTITY`);
});

describe('configuração do motor', () => {
  it('registra a versão uma vez e recusa a mesma versão com outra configuração', async () => {
    expect(await ensureEngineConfig(db)).toBe(ENGINE_CONFIG.version);
    expect(await ensureEngineConfig(db)).toBe(ENGINE_CONFIG.version);
    await db.$executeRawUnsafe(`DELETE FROM cryptoradar.engine_config`);
    await db.engineConfig.create({
      data: { version: ENGINE_CONFIG.version, configHash: '0'.repeat(64), config: {} },
    });
    await expect(ensureEngineConfig(db)).rejects.toBeInstanceOf(EngineConfigMismatchError);
  });

  it('engine_config é imutável', async () => {
    await ensureEngineConfig(db);
    await expect(
      db.engineConfig.update({ where: { version: ENGINE_CONFIG.version }, data: { config: {} } }),
    ).rejects.toThrow(/imutável/);
  });
});

describe('ciclo de análise', () => {
  it('analisa, grava o histórico (inclusive sem dados) e é idempotente', async () => {
    await ensureEngineConfig(db);
    const aaa = await instrument('AAAUSDT');
    const aaaPerp = await instrument('AAAUSDT', 'USDM');
    const bbb = await instrument('BBBUSDT'); // sem candles
    await candles(aaa, '1d', 500);
    await candles(aaa, '4h', 500);
    await candles(aaa, '1h', 48); // variação de preço em 24 h
    await db.openInterestStat.createMany({
      data: [
        {
          instrumentId: aaaPerp,
          period: 'H1',
          periodEnd: new Date(AS_OF),
          sumOpenInterest: '1100',
          sumOpenInterestValue: '1',
        },
        {
          instrumentId: aaaPerp,
          period: 'H1',
          periodEnd: new Date(AS_OF - DAY),
          sumOpenInterest: '1000',
          sumOpenInterestValue: '1',
        },
      ],
    });

    const assets = [
      { spotInstrumentId: aaa, usdmInstrumentId: aaaPerp, symbol: 'AAAUSDT' },
      { spotInstrumentId: bbb, usdmInstrumentId: null, symbol: 'BBBUSDT' },
    ];
    const result = await runAnalysisCycle(db, {
      strategy: 'SWING_TRADE',
      triggerOpenTime: TRIGGER,
      assets,
    });
    expect(result).toMatchObject({ total: 2, withDirection: 1, withoutDirection: 1, failed: 0 });
    expect(await cycleDone(db, 'SWING_TRADE', TRIGGER)).toBe(true);

    const rows = await db.analysis.findMany({ orderBy: { spotInstrumentId: 'asc' } });
    expect(rows[0]).toMatchObject({
      status: 'COMPLETE',
      direction: 'BULLISH',
      horizon: 'WEEKLY',
      asOf: new Date(AS_OF),
    });
    // Regressão: janela do 1d termina no último diário fechado, não em as_of − 1 dia.
    const windowRow = rows[0]!.dataWindow as Record<string, { last: number }>;
    expect(windowRow['1d']!.last).toBe(Date.UTC(2026, 4, 31));
    expect(rows[1]).toMatchObject({ status: 'STALE', direction: null });
    const factors = rows[0]!.factors as {
      id: string;
      tf: string;
      signal: number | null;
      weight: number;
      values: Record<string, number>;
    }[];
    expect(
      factors.find((f) => f.id === 'oi_price' && f.tf === '1d')!.values.oiChange24h,
    ).toBeCloseTo(0.1, 10);
    expect(factors.every((f) => f.weight > 0)).toBe(true);

    // Repetir o ciclo não duplica análises.
    await runAnalysisCycle(db, { strategy: 'SWING_TRADE', triggerOpenTime: TRIGGER, assets });
    expect(await db.analysis.count()).toBe(2);
    expect(await db.analysisRun.count()).toBe(2);
  });

  it('falha de um ativo vira análise FAILED com o nome do erro, sem parar o ciclo', async () => {
    await ensureEngineConfig(db);
    const aaa = await instrument('AAAUSDT');
    const bbb = await instrument('BBBUSDT');
    class FalhaDeTesteError extends Error {
      override name = 'FalhaDeTesteError';
    }
    const result = await runAnalysisCycle(db, {
      strategy: 'SWING_TRADE',
      triggerOpenTime: TRIGGER,
      assets: [
        { spotInstrumentId: aaa, usdmInstrumentId: null, symbol: 'AAAUSDT' },
        { spotInstrumentId: bbb, usdmInstrumentId: null, symbol: 'BBBUSDT' },
      ],
      analyzer: async (database, strategy, asset, asOf) => {
        if (asset.symbol === 'AAAUSDT') throw new FalhaDeTesteError('detalhe interno');
        return analyzeAsset(database, strategy, asset, asOf);
      },
    });
    expect(result).toMatchObject({ failed: 1, withoutDirection: 1 });
    const failed = await db.analysis.findFirstOrThrow({ where: { status: 'FAILED' } });
    expect(failed).toMatchObject({ errorCode: 'FalhaDeTesteError', score: null, direction: null });
    expect((await db.analysisRun.findFirstOrThrow()).status).toBe('PARTIAL');
  });

  it('erro de gravação marca o ciclo inteiro como FAILED', async () => {
    await ensureEngineConfig(db);
    const aaa = await instrument('AAAUSDT');
    await expect(
      runAnalysisCycle(db, {
        strategy: 'SWING_TRADE',
        triggerOpenTime: TRIGGER,
        assets: [{ spotInstrumentId: aaa, usdmInstrumentId: 999_999, symbol: 'AAAUSDT' }], // FK inexistente
      }),
    ).rejects.toThrow();
    expect(await db.analysisRun.findFirstOrThrow()).toMatchObject({ status: 'FAILED' });
    expect(await cycleDone(db, 'SWING_TRADE', TRIGGER)).toBe(false); // será tentado de novo
  });

  it('moeda que entra depois do ciclo é analisada no mesmo gatilho, só ela', async () => {
    await ensureEngineConfig(db);
    const aaa = await instrument('AAAUSDT');
    const bbb = await instrument('BBBUSDT');
    const a = { spotInstrumentId: aaa, usdmInstrumentId: null, symbol: 'AAAUSDT' };
    const b = { spotInstrumentId: bbb, usdmInstrumentId: null, symbol: 'BBBUSDT' };
    await runAnalysisCycle(db, { strategy: 'SWING_TRADE', triggerOpenTime: TRIGGER, assets: [a] });
    expect(await cycleDone(db, 'SWING_TRADE', TRIGGER)).toBe(true);
    // BBB entrou no universo depois: só ela fica pendente neste gatilho.
    expect(await assetsWithoutAnalysis(db, 'SWING_TRADE', TRIGGER, [a, b])).toEqual([b]);
    // Outra estratégia ou outro gatilho não contam como feito.
    expect(await assetsWithoutAnalysis(db, 'DAY_TRADE', TRIGGER, [a])).toEqual([a]);
    expect(await assetsWithoutAnalysis(db, 'SWING_TRADE', TRIGGER + H4, [a])).toEqual([a]);
    await runAnalysisCycle(db, { strategy: 'SWING_TRADE', triggerOpenTime: TRIGGER, assets: [b] });
    expect(await assetsWithoutAnalysis(db, 'SWING_TRADE', TRIGGER, [a, b])).toEqual([]);
    expect(await db.analysis.count()).toBe(2);
  });

  it('gatilho devido respeita a carência de 2 min', () => {
    const close = Date.UTC(2026, 5, 1, 12);
    expect(dueTriggerOpenTime('SWING_TRADE', close + 60_000)).toBe(close - 2 * H4);
    expect(dueTriggerOpenTime('SWING_TRADE', close + 3 * 60_000)).toBe(close - H4);
    expect(dueTriggerOpenTime('DAY_TRADE', close + 3 * 60_000)).toBe(close - INTERVAL_MS['1h']);
  });
});

describe('integridade no banco', () => {
  async function seed() {
    await ensureEngineConfig(db);
    const id = await instrument('AAAUSDT');
    const run = await db.analysisRun.create({
      data: {
        engineVersion: ENGINE_CONFIG.version,
        strategy: 'DAY_TRADE',
        triggerInterval: 'H1',
        triggerOpenTime: new Date(TRIGGER),
        assetsTotal: 1,
      },
    });
    const base = {
      runId: run.id,
      spotInstrumentId: id,
      strategy: 'DAY_TRADE' as const,
      horizon: 'DAILY' as const,
      asOf: new Date(AS_OF),
      engineVersion: ENGINE_CONFIG.version,
      flags: [],
    };
    return { base, run };
  }

  it('análise é imutável', async () => {
    const { base } = await seed();
    const a = await db.analysis.create({
      data: { ...base, status: 'COMPLETE', direction: 'NEUTRAL', score: 0, coverage: 100 },
    });
    await expect(db.analysis.update({ where: { id: a.id }, data: { score: 90 } })).rejects.toThrow(
      /imutável/,
    );
  });

  it('recusa direção sem análise publicável, score fora da faixa e falha sem código', async () => {
    const { base } = await seed();
    await expect(
      db.analysis.create({
        data: { ...base, status: 'STALE', direction: 'BULLISH', score: 50, coverage: 100 },
      }),
    ).rejects.toThrow(/analysis_direction_status/);
    await expect(
      db.analysis.create({ data: { ...base, status: 'COMPLETE', score: 50, coverage: 100 } }),
    ).rejects.toThrow(/analysis_direction_required/);
    await expect(
      db.analysis.create({
        data: { ...base, status: 'COMPLETE', direction: 'BULLISH', score: 101, coverage: 100 },
      }),
    ).rejects.toThrow(/analysis_score_range/);
    await expect(db.analysis.create({ data: { ...base, status: 'FAILED' } })).rejects.toThrow(
      /analysis_failed_shape/,
    );
  });

  it('retenção apaga só fora da janela, preserva Position e ciclos com análises', async () => {
    const { base, run } = await seed();
    const old = new Date(AS_OF - 40 * DAY);
    await db.analysis.createMany({
      data: [
        { ...base, asOf: old, status: 'COMPLETE', direction: 'NEUTRAL', score: 0, coverage: 100 },
        { ...base, status: 'COMPLETE', direction: 'NEUTRAL', score: 0, coverage: 100 },
        {
          ...base,
          asOf: old,
          strategy: 'POSITION_TRADE',
          horizon: 'MONTHLY',
          status: 'COMPLETE',
          direction: 'NEUTRAL',
          score: 0,
          coverage: 100,
        },
      ],
    });
    const deleted = await applyAnalysisRetention(db, AS_OF, { runAuditDays: 0 });
    expect(deleted.analysis_DAY_TRADE).toBe(1);
    expect(await db.analysis.count()).toBe(2);
    expect(deleted.analysis_run).toBe(0); // o ciclo ainda tem análises
    expect(await db.analysisRun.findUnique({ where: { id: run.id } })).not.toBeNull();
  });
});
