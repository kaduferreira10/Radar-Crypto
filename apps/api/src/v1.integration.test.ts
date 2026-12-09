import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { describeDatabaseUrl } from '@cryptoradar/config';
import { INFORMATIONAL_DISCLAIMER, TOKENIZED_STOCK_DISCLAIMER } from '@cryptoradar/core';
import { createPrismaClient } from '@cryptoradar/db';
import { configHash, ENGINE_CONFIG } from '@cryptoradar/engine';
import { createLogger } from '@cryptoradar/logger';
import { createApp } from './app.ts';

// Dados SINTÉTICOS (ativos fictícios AAAUSDT/BBBUSDT/CCCUSDT, valores inventados).

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL não definida');
if (describeDatabaseUrl(url).kind !== 'local') throw new Error('TEST_DATABASE_URL deve ser local');
const db = createPrismaClient({ databaseUrl: url });

const app = createApp({
  logger: createLogger({ level: 'fatal', write: () => {} }),
  version: 'test',
  checkDatabase: async () => ({ status: 'up', latencyMs: 1 }),
  db,
  corsOrigins: ['http://localhost:5173'],
});
interface Item {
  symbol: string;
  score: number | null;
  [key: string]: unknown;
}
interface Body {
  disclaimer?: string;
  assetDisclaimer?: string | null;
  tickSize?: string | null;
  horizon?: string;
  items: Item[] & unknown[][];
  error: { code: string };
  analyses: Record<string, (Item & { factors: { id: string }[] }) | null>;
  engine: Record<string, unknown>;
  worker: { lastHeartbeatAt: string | null };
  strategies: unknown[];
}
const get = async (path: string, headers: Record<string, string> = {}) => {
  const res = await app.request(path, { headers });
  return { res, body: (await res.json()) as Body };
};

const T = Date.UTC(2026, 5, 1, 12);
const M15 = 15 * 60_000;
const V = ENGINE_CONFIG.version;

beforeAll(async () => {
  await db.$executeRawUnsafe(`
    TRUNCATE cryptoradar.analysis, cryptoradar.analysis_run, cryptoradar.engine_config,
      cryptoradar.universe_member, cryptoradar.universe_snapshot, cryptoradar.candle,
      cryptoradar.funding_rate, cryptoradar.open_interest_stat, cryptoradar.long_short_ratio,
      cryptoradar.liquidation_bucket, cryptoradar.data_gap, cryptoradar.ingestion_run,
      cryptoradar.worker_heartbeat, cryptoradar.instrument RESTART IDENTITY`);
  await db.engineConfig.create({
    data: {
      version: V,
      configHash: configHash(),
      config: JSON.parse(JSON.stringify(ENGINE_CONFIG)),
    },
  });
  const mk = (symbol: string, tickSize?: string) =>
    db.instrument.create({
      data: {
        market: 'SPOT',
        symbol,
        ...(tickSize ? { tickSize } : {}),
        baseAsset: symbol.slice(0, 3),
        quoteAsset: 'USDT',
        status: 'TRADING',
        lastSyncedAt: new Date(T),
      },
    });
  const [a, b, c] = [await mk('AAAUSDT', '0.00000001'), await mk('BBBUSDT'), await mk('CCCUSDT')]; // CCC: sem análise
  // 15m: 24 h + 1 candle para variação de 24 h (100 → 110 = +10%).
  await db.candle.createMany({
    data: Array.from({ length: 97 }, (_, i) => {
      const price = i === 96 ? '110.12345678' : '100.00000000';
      return {
        instrumentId: a.id,
        interval: 'M15' as const,
        openTime: new Date(T - (96 - i) * M15),
        open: price,
        high: price,
        low: price,
        close: price,
        volume: '1',
        quoteVolume: '1',
        trades: 1,
        takerBuyBaseVolume: '0',
        takerBuyQuoteVolume: '0',
        source: 'REST' as const,
      };
    }),
  });
  void c;
  const run = await db.analysisRun.create({
    data: {
      engineVersion: V,
      strategy: 'SWING_TRADE',
      triggerInterval: 'H4',
      triggerOpenTime: new Date(T),
      assetsTotal: 2,
    },
  });
  const base = {
    runId: run.id,
    strategy: 'SWING_TRADE' as const,
    horizon: 'WEEKLY' as const,
    engineVersion: V,
    flags: [] as string[],
  };
  await db.analysis.createMany({
    data: [
      // AAA: uma antiga e uma recente (a recente deve prevalecer).
      {
        ...base,
        spotInstrumentId: a.id,
        asOf: new Date(T - 4 * 3_600_000),
        status: 'COMPLETE',
        direction: 'BEARISH',
        score: -40,
        coverage: 90,
      },
      {
        ...base,
        spotInstrumentId: a.id,
        asOf: new Date(T),
        status: 'COMPLETE',
        direction: 'BULLISH',
        score: 62,
        coverage: 83,
        factors: [
          { id: 'trend_stack', tf: '1d', signal: 1, weight: 0.0875, values: { close: 110 } },
        ],
        flags: ['sem_derivativos'],
      },
      {
        ...base,
        spotInstrumentId: b.id,
        asOf: new Date(T),
        status: 'STALE',
        score: 10,
        coverage: 70,
      },
    ],
  });
  // Ação tokenizada SINTÉTICA (SSSB): aparece só na sua seção.
  const stock = await db.instrument.create({
    data: {
      market: 'SPOT',
      symbol: 'SSSBUSDT',
      baseAsset: 'SSSB',
      quoteAsset: 'USDT',
      status: 'TRADING',
      lastSyncedAt: new Date(T),
      assetClass: 'TOKENIZED_STOCK',
    },
  });
  await db.analysis.create({
    data: {
      ...base,
      spotInstrumentId: stock.id,
      asOf: new Date(T),
      status: 'INSUFFICIENT_DATA',
      score: 5,
      coverage: 40,
    },
  });
  await db.workerHeartbeat.create({
    data: { workerId: 'w', version: '0', startedAt: new Date(T), lastBeatAt: new Date(T) },
  });
});
afterAll(() => db.$disconnect());

describe('API pública v1', () => {
  it('GET /v1/radar: mais recente por ativo, publicáveis primeiro, com preço e aviso', async () => {
    const { res, body } = await get('/v1/radar?strategy=SWING_TRADE');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('max-age=30');
    expect(body.disclaimer).toBe(INFORMATIONAL_DISCLAIMER);
    expect(body.horizon).toBe('WEEKLY');
    expect(body.items.map((i) => i.symbol)).toEqual(['AAAUSDT', 'BBBUSDT']);
    expect(body.items[0]).toMatchObject({
      direction: 'BULLISH',
      score: 62,
      strength: 62,
      coverage: 83,
      flags: ['sem_derivativos'],
      tickSize: '0.00000001',
      price: { last: '110.12345678', change24hPercent: '10.12' },
    });
    expect(body.items[1]).toMatchObject({
      status: 'STALE',
      direction: null,
      price: null,
      tickSize: null,
    });
  });

  it('ações tokenizadas: seção separada, com aviso próprio', async () => {
    const crypto = await get('/v1/radar?strategy=SWING_TRADE&assetClass=CRYPTO');
    expect(crypto.body.items.map((i) => i.symbol)).toEqual(['AAAUSDT', 'BBBUSDT']);
    expect(crypto.body.assetDisclaimer).toBeNull();
    const stocks = await get('/v1/radar?strategy=SWING_TRADE&assetClass=TOKENIZED_STOCK');
    expect(stocks.body.items.map((i) => i.symbol)).toEqual(['SSSBUSDT']);
    expect(stocks.body.assetDisclaimer).toBe(TOKENIZED_STOCK_DISCLAIMER);
    expect(stocks.body.disclaimer).toBe(INFORMATIONAL_DISCLAIMER);
    const detail = await get('/v1/assets/SSSBUSDT');
    expect(detail.body).toMatchObject({
      assetClass: 'TOKENIZED_STOCK',
      assetDisclaimer: TOKENIZED_STOCK_DISCLAIMER,
    });
    expect((await get('/v1/assets/AAAUSDT')).body.assetDisclaimer).toBeNull();
    expect((await get('/v1/radar?strategy=SWING_TRADE&assetClass=ACOES')).res.status).toBe(400);
  });

  it('com seleção vigente, o radar lista só os ativos selecionados', async () => {
    // AAA selecionado; BBB e SSSB fora (ex.: saíram na troca semanal). As análises
    // antigas continuam no histórico e no detalhe, mas não aparecem no radar.
    const aaa = await db.instrument.findFirstOrThrow({ where: { symbol: 'AAAUSDT' } });
    const snapshot = await db.universeSnapshot.create({
      data: {
        asOf: new Date(Date.UTC(2026, 11, 7)),
        criteria: { version: 'teste' },
        exclusions: [],
        eligibleCount: 1,
        isActive: true,
        members: { create: [{ rank: 1, spotInstrumentId: aaa.id, medianQuoteVolume: '1' }] },
      },
    });
    try {
      const crypto = await get('/v1/radar?strategy=SWING_TRADE');
      expect(crypto.body.items.map((i) => i.symbol)).toEqual(['AAAUSDT']);
      const stocks = await get('/v1/radar?strategy=SWING_TRADE&assetClass=TOKENIZED_STOCK');
      expect(stocks.body.items).toEqual([]);
      expect((await get('/v1/assets/BBBUSDT')).res.status).toBe(200);
    } finally {
      await db.universeMember.deleteMany({ where: { snapshotId: snapshot.id } });
      await db.universeSnapshot.delete({ where: { id: snapshot.id } });
    }
  });

  it('filtra por direção e valida parâmetros', async () => {
    expect((await get('/v1/radar?strategy=SWING_TRADE&direction=BEARISH')).body.items).toEqual([]);
    const bad = await get('/v1/radar?strategy=HODL');
    expect(bad.res.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /v1/assets/:symbol: detalhe por estratégia com fatores', async () => {
    const { res, body } = await get('/v1/assets/AAAUSDT');
    expect(res.status).toBe(200);
    expect(body.analyses.SWING_TRADE).toMatchObject({ direction: 'BULLISH', score: 62 });
    expect(body.analyses.SWING_TRADE!.factors[0]!.id).toBe('trend_stack');
    // Resumo automático por regras (gratuito, sem IA), calculado da análise gravada.
    const summary = (body.analyses.SWING_TRADE as unknown as { summary: Record<string, unknown> })
      .summary;
    expect(summary).toMatchObject({ kind: 'rules', version: '1.1.0' });
    expect(String(summary.summary)).toContain('alinhamento 62/100');
    expect(body.analyses.DAY_TRADE).toBeNull();
    // Decimal sem notação exponencial (1e-8 quebraria a formatação no frontend).
    expect(body.tickSize).toBe('0.00000001');
    expect(body.disclaimer).toBe(INFORMATIONAL_DISCLAIMER);
  });

  it('ativo sem análise ou inexistente ⇒ 404; símbolo malformado ⇒ 400', async () => {
    expect((await get('/v1/assets/CCCUSDT')).res.status).toBe(404);
    expect((await get('/v1/assets/ZZZUSDT')).res.status).toBe(404);
    expect((await get('/v1/assets/btc-usdt')).res.status).toBe(400);
  });

  it('histórico em ordem decrescente, com paginação por "before"', async () => {
    const all = await get('/v1/assets/AAAUSDT/history?strategy=SWING_TRADE');
    expect(all.body.items.map((i) => i.score)).toEqual([62, -40]);
    const older = await get(
      `/v1/assets/AAAUSDT/history?strategy=SWING_TRADE&before=${new Date(T).toISOString()}`,
    );
    expect(older.body.items.map((i) => i.score)).toEqual([-40]);
    expect(
      (await get('/v1/assets/AAAUSDT/history?strategy=SWING_TRADE&limit=501')).res.status,
    ).toBe(400);
  });

  it('candles em ordem cronológica, decimais como texto', async () => {
    const { body } = await get('/v1/assets/AAAUSDT/candles?interval=15m&limit=2');
    expect(body.items).toHaveLength(2);
    expect(body.items[1]).toEqual([
      new Date(T).toISOString(),
      '110.12345678',
      '110.12345678',
      '110.12345678',
      '110.12345678',
      '1',
    ]);
    expect(String(body.items[0]![0]) < String(body.items[1]![0])).toBe(true);
  });

  it('GET /v1/meta: versão do motor, hash, aviso e último heartbeat', async () => {
    const { body } = await get('/v1/meta');
    expect(body.engine).toMatchObject({ version: V, configHash: configHash() });
    expect(body.worker.lastHeartbeatAt).toBe(new Date(T).toISOString());
    expect(body.strategies).toHaveLength(3);
  });

  it('CORS só para origem autorizada; métodos de escrita não existem', async () => {
    const ok = await get('/v1/meta', { origin: 'http://localhost:5173' });
    expect(ok.res.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    const other = await get('/v1/meta', { origin: 'https://evil.example' });
    expect(other.res.headers.get('access-control-allow-origin')).toBeNull();
    const post = await app.request('/v1/radar?strategy=SWING_TRADE', { method: 'POST' });
    expect(post.status).toBe(404);
  });
});
