import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_STOCK_UNIVERSE_CRITERIA,
  DEFAULT_UNIVERSE_CRITERIA,
  type StreamConnectionOptions,
} from '@cryptoradar/binance';
import { describeDatabaseUrl } from '@cryptoradar/config';
import { createPrismaClient } from '@cryptoradar/db';
import { activeUniverse, type RetentionPolicy } from '@cryptoradar/ingestion';
import { createFakeSpotMarket, type FakeCoin } from '@cryptoradar/ingestion/testing';
import { createLogger } from '@cryptoradar/logger';
import { createIngestionRuntime, type IngestionRuntime } from './ingestion-runtime.ts';

// Mercado SINTÉTICO (moedas fictícias AAA…DDD, volumes e candles inventados).
// Verifica o fluxo do worker: seleção só com Spot, troca semanal sem parar a
// coleta e análise imediata de quem entra. Nada aqui acessa a Binance.

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL não definida: veja docs/development.md');
if (describeDatabaseUrl(url).kind !== 'local') throw new Error('TEST_DATABASE_URL deve ser local');

const db = createPrismaClient({ databaseUrl: url });
afterAll(() => db.$disconnect());

const DAY = 86_400_000;
const MONDAY = Date.UTC(2026, 0, 5, 0, 40); // segunda-feira, depois das 00:30 UTC
const RETENTION: RetentionPolicy = {
  candles: { '15m': 1, '1h': 2, '4h': 3, '1d': 5, '1w': 14 },
  openInterestDays: 2,
  longShortDays: 2,
  fundingDays: 2,
  liquidationDays: 2,
  auditDays: 2,
};

// STKB faz o papel de uma ação tokenizada (lista explícita só dos testes).
const STOCKS = {
  STKB: { name: 'Ação fictícia', kind: 'STOCK', listedOn: '2025-01-01', source: 'teste' },
} as const;
const coins = (spec: Record<string, string>): FakeCoin[] =>
  Object.entries({ ...spec, STKB: '5000000' }).map(([base, dailyQuoteVolume]) => ({
    base,
    dailyQuoteVolume,
  }));

let clock = MONDAY;
let runtime: IngestionRuntime | undefined;

beforeEach(async () => {
  clock = MONDAY;
  await db.$executeRawUnsafe(`
    TRUNCATE cryptoradar.analysis, cryptoradar.analysis_run, cryptoradar.engine_config, cryptoradar.universe_member, cryptoradar.universe_snapshot, cryptoradar.candle,
      cryptoradar.funding_rate, cryptoradar.open_interest_stat, cryptoradar.long_short_ratio,
      cryptoradar.liquidation_bucket, cryptoradar.data_gap, cryptoradar.ingestion_run,
      cryptoradar.worker_heartbeat, cryptoradar.instrument RESTART IDENTITY`);
});

afterEach(async () => {
  await runtime?.stop();
  runtime = undefined;
});

function setup(spec: Record<string, string>) {
  const spot = createFakeSpotMarket({ coins: coins(spec), now: () => clock });
  let exchangeInfoCalls = 0;
  const exchangeInfo = spot.exchangeInfo.bind(spot);
  spot.exchangeInfo = async () => {
    exchangeInfoCalls++;
    return exchangeInfo();
  };
  const streams: { url: string; stopped: boolean }[] = [];
  runtime = createIngestionRuntime({
    db,
    logger: createLogger({ level: 'fatal', write: () => {} }),
    spot,
    config: {
      futuresEnabled: false,
      storageLimitBytes: 10 * 1024 ** 3,
      retention: RETENTION,
      universeCriteria: {
        ...DEFAULT_UNIVERSE_CRITERIA,
        targetSize: 3,
        retainUntilRank: 3,
        tokenizedStocks: STOCKS,
      },
      universeLimits: { minEligible: 2, maxRemovedRatio: 0.5 },
      stockUniverseCriteria: {
        ...DEFAULT_STOCK_UNIVERSE_CRITERIA,
        targetSize: 2,
        retainUntilRank: 2,
        tokenizedStocks: STOCKS,
      },
      stockUniverseLimits: { minEligible: 1, maxRemovedRatio: 1 },
    },
    now: () => clock,
    createConnection: (options: StreamConnectionOptions) => {
      const entry = { url: options.url, stopped: false };
      streams.push(entry);
      return {
        start: () => {},
        stop: () => void (entry.stopped = true),
        state: 'idle' as never,
      };
    },
  });
  const openStreams = () =>
    streams
      .filter((s) => !s.stopped)
      .map((s) => s.url)
      .join(' ');
  return { spot, streams, openStreams, exchangeInfoCalls: () => exchangeInfoCalls };
}

const analyzedSymbols = async () =>
  (
    await db.analysis.findMany({
      distinct: ['spotInstrumentId'],
      select: { spot: { select: { symbol: true } } },
    })
  )
    .map((a) => a.spot.symbol)
    .sort();

describe('worker: universo só com Spot (proposta 0007, etapa 3)', () => {
  it('sem universo e com Futures desligado: seleciona pelo Spot, coleta e analisa', async () => {
    const { openStreams } = setup({ AAA: '9000000', BBB: '8000000', CCC: '7000000', DDD: '1000' });
    await runtime!.start();
    await vi.waitFor(async () => expect(await analyzedSymbols()).toHaveLength(4), {
      timeout: 10_000,
      interval: 100,
    });
    const active = await activeUniverse(db);
    expect(active?.members.map((m) => [m.spot.symbol, m.usdm])).toEqual([
      ['AAAUSDT', null],
      ['BBBUSDT', null],
      ['CCCUSDT', null],
    ]);
    const snapshot = await db.universeSnapshot.findFirstOrThrow({
      where: { isActive: true, segment: 'CRYPTO' },
    });
    expect(snapshot.method).toBe('SPOT_ONLY');
    // A ação tokenizada tem a sua seleção, é coletada e analisada, fora das criptos.
    expect(
      (await activeUniverse(db, 'TOKENIZED_STOCK'))?.members.map((m) => m.spot.symbol),
    ).toEqual(['STKBUSDT']);
    expect(openStreams()).toContain('stkbusdt@kline_1h');
    expect(openStreams()).toContain('aaausdt@kline_1h');
    expect(openStreams()).not.toContain('dddusdt');
    expect(await db.candle.count({ where: { instrument: { symbol: 'CCCUSDT' } } })).toBeGreaterThan(
      0,
    );
  });

  it('troca semanal: nova moeda é coletada e analisada na hora; quem sai deixa de ser coletado', async () => {
    const { spot, openStreams } = setup({ AAA: '9000000', BBB: '8000000', CCC: '7000000' });
    await runtime!.start();
    await vi.waitFor(async () => expect(await analyzedSymbols()).toHaveLength(4), {
      timeout: 10_000,
      interval: 100,
    });

    // Na mesma semana não há nova seleção.
    clock += DAY;
    await runtime!.runJob('universe-refresh', { wait: true });
    expect(await db.universeSnapshot.count({ where: { segment: 'CRYPTO' } })).toBe(1);

    // Semana seguinte: CCC perde liquidez e DDD aparece com volume alto.
    spot.coins = coins({ AAA: '9000000', BBB: '8000000', CCC: '1000', DDD: '20000000' });
    clock = MONDAY + 7 * DAY;
    await runtime!.runJob('universe-refresh', { wait: true });

    const snapshots = await db.universeSnapshot.findMany({
      where: { segment: 'CRYPTO' },
      orderBy: { id: 'asc' },
    });
    expect(snapshots).toHaveLength(2);
    expect(snapshots[1]!.changes).toEqual({
      added: ['DDDUSDT'],
      removed: [{ spotSymbol: 'CCCUSDT', reason: 'LOW_VOLUME' }],
      kept: ['AAAUSDT', 'BBBUSDT'],
    });
    expect(openStreams()).toContain('dddusdt@kline_1h');
    expect(openStreams()).not.toContain('cccusdt');
    expect(await db.candle.count({ where: { instrument: { symbol: 'DDDUSDT' } } })).toBeGreaterThan(
      0,
    );
    // DDD já tem análise no gatilho atual, sem esperar o próximo fechamento.
    const ddd = await db.analysis.findMany({ where: { spot: { symbol: 'DDDUSDT' } } });
    expect(ddd.map((a) => a.strategy).sort()).toEqual([
      'DAY_TRADE',
      'POSITION_TRADE',
      'SWING_TRADE',
    ]);
  });

  it('seleção recusada pelas travas mantém a lista e a coleta atuais', async () => {
    const { spot, openStreams } = setup({ AAA: '9000000', BBB: '8000000', CCC: '7000000' });
    await runtime!.start();
    await vi.waitFor(async () => expect(await analyzedSymbols()).toHaveLength(4), {
      timeout: 10_000,
      interval: 100,
    });
    const before = openStreams();
    spot.coins = coins({ XXX: '9000000', YYY: '9000000', ZZZ: '9000000' });
    clock = MONDAY + 7 * DAY;
    await runtime!.runJob('universe-refresh', { wait: true });
    expect(await db.universeSnapshot.count({ where: { segment: 'CRYPTO' } })).toBe(1);
    expect(openStreams().split(' ').sort()).toEqual(before.split(' ').sort());
    expect(
      await db.ingestionRun.findFirst({ where: { job: 'universe:refresh', status: 'FAILED' } }),
    ).toMatchObject({ errorCode: 'UniverseChangeRejectedError' });
    // Recusa vale pela semana: não tenta de novo a cada verificação.
    clock += 60 * 60_000;
    await runtime!.runJob('universe-refresh', { wait: true });
    expect(await db.ingestionRun.count({ where: { job: 'universe:refresh' } })).toBe(2);
  });

  it('com universo vigente, inicia sem depender da Binance responder', async () => {
    const first = setup({ AAA: '9000000', BBB: '8000000', CCC: '7000000' });
    await runtime!.start();
    await vi.waitFor(async () => expect(await analyzedSymbols()).toHaveLength(4), {
      timeout: 10_000,
      interval: 100,
    });
    expect(first.exchangeInfoCalls()).toBeGreaterThan(0);
    await runtime!.stop();

    const second = setup({ AAA: '9000000', BBB: '8000000', CCC: '7000000' });
    clock += 60_000;
    await runtime!.start();
    await vi.waitFor(() => expect(second.openStreams()).toContain('cccusdt@kline_1h'), {
      timeout: 10_000,
      interval: 100,
    });
    expect(second.exchangeInfoCalls()).toBe(0);
  });
});
