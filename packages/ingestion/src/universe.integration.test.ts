import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_STOCK_UNIVERSE_CRITERIA,
  DEFAULT_UNIVERSE_CRITERIA,
  type UniverseMember,
  type UniverseResult,
} from '@cryptoradar/binance';
import { describeDatabaseUrl } from '@cryptoradar/config';
import { createPrismaClient } from '@cryptoradar/db';
import {
  activeUniverse,
  knownFirstDailyOpenTimes,
  saveUniverseSnapshot,
} from './repositories/universe.ts';
import {
  refreshUniverse,
  UNIVERSE_REFRESH_JOB,
  UNIVERSE_REFRESH_JOBS,
} from './services/universe-refresh.ts';
import { createFakeSpotMarket, type FakeCoin } from './testing/fake-spot-market.ts';

// Dados SINTÉTICOS (ativos fictícios AAA, BBB e CCC; valores inventados).

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL não definida: veja docs/development.md');
if (describeDatabaseUrl(url).kind !== 'local') throw new Error('TEST_DATABASE_URL deve ser local');

const db = createPrismaClient({ databaseUrl: url });
afterAll(() => db.$disconnect());

const T0 = Date.UTC(2026, 0, 1);
const FIRST = Date.UTC(2020, 0, 1);
const ids = { spot: new Map<string, number>(), usdm: new Map<string, number>() };

beforeEach(async () => {
  await db.$executeRawUnsafe(`
    TRUNCATE cryptoradar.analysis, cryptoradar.analysis_run, cryptoradar.engine_config, cryptoradar.universe_member, cryptoradar.universe_snapshot, cryptoradar.candle,
      cryptoradar.funding_rate, cryptoradar.open_interest_stat, cryptoradar.long_short_ratio,
      cryptoradar.liquidation_bucket, cryptoradar.data_gap, cryptoradar.ingestion_run,
      cryptoradar.worker_heartbeat, cryptoradar.instrument RESTART IDENTITY`);
  ids.spot.clear();
  ids.usdm.clear();
  for (const base of ['AAA', 'BBB', 'CCC']) {
    for (const market of ['SPOT', 'USDM'] as const) {
      const row = await db.instrument.create({
        data: {
          market,
          symbol: `${base}USDT`,
          baseAsset: base,
          quoteAsset: 'USDT',
          status: 'TRADING',
          lastSyncedAt: new Date(T0),
        },
      });
      ids[market === 'SPOT' ? 'spot' : 'usdm'].set(row.symbol, row.id);
    }
  }
});

function member(rank: number, base: string, perpetual: boolean): UniverseMember {
  return {
    rank,
    spotSymbol: `${base}USDT`,
    usdmSymbol: perpetual ? `${base}USDT` : null,
    baseAsset: base,
    medianQuoteVolume: String(1000 - rank),
    medianTrades: 20_000,
    firstDailyOpenTime: FIRST + rank * 86_400_000,
    perpetualOnboardDate: perpetual ? FIRST : null,
    eligibleRank: rank,
    retained: false,
  };
}

function result(members: UniverseMember[], extra: Partial<UniverseResult> = {}): UniverseResult {
  return {
    asOf: T0,
    criteria: DEFAULT_UNIVERSE_CRITERIA,
    method: 'SPOT_ONLY',
    members,
    excluded: [],
    eligibleCount: members.length,
    ...extra,
  };
}

describe('seleção do universo no banco (proposta 0007, etapa 2)', () => {
  it('grava moedas sem perpétuo, método e diferença em relação à seleção anterior', async () => {
    const first = await saveUniverseSnapshot(
      db,
      result([member(1, 'AAA', true), member(2, 'BBB', false)], {
        method: 'SPOT_WITH_PERPETUAL',
      }),
      ids,
    );
    expect(first.changes).toEqual({ added: ['AAAUSDT', 'BBBUSDT'], removed: [], kept: [] });

    const second = await saveUniverseSnapshot(
      db,
      result([member(1, 'BBB', false), member(2, 'CCC', false)], {
        excluded: [{ spotSymbol: 'AAAUSDT', reason: 'LOW_VOLUME' }],
      }),
      ids,
    );
    expect(second.changes).toEqual({
      added: ['CCCUSDT'],
      removed: [{ spotSymbol: 'AAAUSDT', reason: 'LOW_VOLUME' }],
      kept: ['BBBUSDT'],
    });

    const snapshots = await db.universeSnapshot.findMany({ orderBy: { id: 'asc' } });
    expect(snapshots.map((s) => [s.method, s.isActive])).toEqual([
      ['SPOT_WITH_PERPETUAL', false],
      ['SPOT_ONLY', true],
    ]);
    expect(snapshots[1]!.changes).toEqual(second.changes);

    const active = await activeUniverse(db);
    expect(active?.snapshotId).toBe(second.snapshotId);
    expect(active?.members.map((m) => [m.spot.symbol, m.usdm])).toEqual([
      ['BBBUSDT', null],
      ['CCCUSDT', null],
    ]);
    const old = await db.universeMember.findMany({ where: { snapshotId: first.snapshotId } });
    expect(old.map((m) => m.usdmInstrumentId)).toEqual([ids.usdm.get('AAAUSDT'), null]);
  });

  it('guarda a data do primeiro candle diário dos pares Spot escolhidos', async () => {
    await saveUniverseSnapshot(db, result([member(1, 'AAA', false), member(2, 'CCC', false)]), ids);
    expect(await knownFirstDailyOpenTimes(db)).toEqual({
      AAAUSDT: FIRST + 86_400_000,
      CCCUSDT: FIRST + 2 * 86_400_000,
    });
  });

  it('recusa perpétuo não sincronizado sem gravar nada', async () => {
    await expect(
      saveUniverseSnapshot(db, result([member(1, 'AAA', true)]), {
        spot: ids.spot,
        usdm: new Map(),
      }),
    ).rejects.toThrow('perpétuo não sincronizado');
    expect(await db.universeSnapshot.count()).toBe(0);
  });

  it('o banco recusa método desconhecido e data de primeiro candle em perpétuo', async () => {
    await expect(
      db.universeSnapshot.create({
        data: {
          asOf: new Date(T0),
          criteria: {},
          exclusions: [],
          eligibleCount: 0,
          method: 'FUTURES_ONLY',
        },
      }),
    ).rejects.toThrow();
    await expect(
      db.instrument.update({
        where: { id: ids.usdm.get('AAAUSDT')! },
        data: { firstDailyOpenTime: new Date(FIRST) },
      }),
    ).rejects.toThrow();
  });
});

describe('refreshUniverse (seleção só com Spot + travas + gravação)', () => {
  const NOW = Date.UTC(2026, 0, 5, 0, 30); // segunda-feira
  const coins = (bases: string[], volume = '3000000'): FakeCoin[] =>
    bases.map((base) => ({ base, dailyQuoteVolume: volume }));
  const criteria = { ...DEFAULT_UNIVERSE_CRITERIA, targetSize: 3, retainUntilRank: 4 };
  const limits = { minEligible: 2, maxRemovedRatio: 0.5 };
  let clock = NOW;
  const later = NOW + 7 * 86_400_000;

  beforeEach(async () => {
    clock = NOW;
    await db.$executeRawUnsafe(`TRUNCATE cryptoradar.universe_member, cryptoradar.universe_snapshot,
      cryptoradar.ingestion_run, cryptoradar.instrument RESTART IDENTITY CASCADE`);
  });

  it('primeira seleção: sincroniza instrumentos, grava SPOT_ONLY e devolve os pares', async () => {
    const spot = createFakeSpotMarket({
      coins: coins(['AAA', 'BBB', 'CCC', 'DDD']),
      now: () => NOW,
    });
    const r = await refreshUniverse({ db, spot, now: NOW, criteria, limits });
    expect(r.method).toBe('SPOT_ONLY');
    expect(r.pairs.map((p) => [p.spot.symbol, p.usdm])).toEqual([
      ['AAAUSDT', null],
      ['BBBUSDT', null],
      ['CCCUSDT', null],
    ]);
    expect(r.changes.added).toEqual(['AAAUSDT', 'BBBUSDT', 'CCCUSDT']);
    const instruments = await db.instrument.findMany({ orderBy: { symbol: 'asc' } });
    expect(instruments.map((i) => [i.market, i.symbol, i.firstDailyOpenTime !== null])).toEqual([
      ['SPOT', 'AAAUSDT', true],
      ['SPOT', 'BBBUSDT', true],
      ['SPOT', 'CCCUSDT', true],
    ]);
    const run = await db.ingestionRun.findFirstOrThrow({ where: { job: UNIVERSE_REFRESH_JOB } });
    expect(run.status).toBe('SUCCEEDED');
    expect(run.details).toMatchObject({ method: 'SPOT_ONLY', eligible: 4, members: 3 });
  });

  it('segunda seleção: reaproveita a data do primeiro candle e mantém quem está na faixa', async () => {
    const spot = createFakeSpotMarket({ coins: coins(['AAA', 'BBB', 'CCC']), now: () => clock });
    await refreshUniverse({ db, spot, now: NOW, criteria, limits });
    // DDD e EEE entram com mais volume. Ranking: DDD, EEE, AAA, BBB, CCC.
    // AAA e BBB ficam (até a 4ª posição, histerese); a vaga restante vai para DDD.
    spot.coins.push(...coins(['DDD', 'EEE'], '9000000'));
    spot.requests.length = 0;
    const r = await refreshUniverse({ db, spot, now: (clock = later), criteria, limits });
    expect(spot.requests.filter((q) => q.startTime === 0).map((q) => q.symbol)).toEqual([
      'DDDUSDT',
      'EEEUSDT',
    ]);
    expect(r.changes).toEqual({
      added: ['DDDUSDT'],
      removed: [{ spotSymbol: 'CCCUSDT', reason: 'BELOW_CUTOFF' }],
      kept: ['AAAUSDT', 'BBBUSDT'],
    });
    expect((await activeUniverse(db))?.members.map((m) => m.spot.symbol).sort()).toEqual(
      r.pairs.map((p) => p.spot.symbol).sort(),
    );
  });

  it('seleção recusada pelas travas não muda a vigente e fica registrada com os motivos', async () => {
    const spot = createFakeSpotMarket({ coins: coins(['AAA', 'BBB', 'CCC']), now: () => clock });
    const first = await refreshUniverse({ db, spot, now: NOW, criteria, limits });
    spot.coins = coins(['XXX', 'YYY', 'ZZZ']);
    await expect(
      refreshUniverse({ db, spot, now: (clock = later), criteria, limits }),
    ).rejects.toThrow('seleção recusada');
    expect((await activeUniverse(db))?.snapshotId).toBe(first.snapshotId);
    const failed = await db.ingestionRun.findFirstOrThrow({
      where: { job: UNIVERSE_REFRESH_JOB, status: 'FAILED' },
    });
    expect(failed.errorCode).toBe('UniverseChangeRejectedError');
    expect(failed.details).toMatchObject({
      problems: ['3 de 3 moedas sairiam de uma vez (máximo 50%)'],
    });
  });
});

describe('ações tokenizadas: seção separada (proposta 0008)', () => {
  // SINTÉTICO: XXXB e YYYB fazem o papel de bStocks; AAA, BBB e CCC de criptos.
  const NOW = Date.UTC(2026, 0, 5, 0, 30);
  const stocks = {
    XXXB: { name: 'Ação X', kind: 'STOCK', listedOn: '2025-01-01', source: 'teste' },
    YYYB: { name: 'Ação Y', kind: 'STOCK', listedOn: '2025-01-01', source: 'teste' },
  } as const;
  const crypto = {
    ...DEFAULT_UNIVERSE_CRITERIA,
    targetSize: 3,
    retainUntilRank: 3,
    tokenizedStocks: stocks,
  };
  const stock = {
    ...DEFAULT_STOCK_UNIVERSE_CRITERIA,
    targetSize: 2,
    retainUntilRank: 2,
    tokenizedStocks: stocks,
  };
  const limits = { minEligible: 2, maxRemovedRatio: 0.5 };

  beforeEach(async () => {
    await db.$executeRawUnsafe(`TRUNCATE cryptoradar.universe_member, cryptoradar.universe_snapshot,
      cryptoradar.ingestion_run, cryptoradar.instrument RESTART IDENTITY CASCADE`);
  });

  it('cada seção tem a sua seleção vigente; ações nunca entram nas criptos', async () => {
    const spot = createFakeSpotMarket({
      coins: ['AAA', 'BBB', 'CCC', 'XXXB', 'YYYB'].map((base) => ({
        base,
        dailyQuoteVolume: base.endsWith('B') && base.length === 4 ? '9000000' : '3000000',
      })),
      now: () => NOW,
    });
    const c = await refreshUniverse({ db, spot, now: NOW, criteria: crypto, limits });
    const s = await refreshUniverse({ db, spot, now: NOW, criteria: stock, limits });
    expect(c.pairs.map((p) => p.spot.symbol)).toEqual(['AAAUSDT', 'BBBUSDT', 'CCCUSDT']);
    expect(s.pairs.map((p) => p.spot.symbol)).toEqual(['XXXBUSDT', 'YYYBUSDT']);
    expect((await activeUniverse(db, 'CRYPTO'))?.snapshotId).toBe(c.snapshotId);
    expect((await activeUniverse(db, 'TOKENIZED_STOCK'))?.snapshotId).toBe(s.snapshotId);

    const snapshots = await db.universeSnapshot.findMany({ orderBy: { id: 'asc' } });
    expect(snapshots.map((x) => [x.segment, x.isActive])).toEqual([
      ['CRYPTO', true],
      ['TOKENIZED_STOCK', true],
    ]);
    expect(snapshots[0]!.exclusions).toEqual(
      expect.arrayContaining([
        { spotSymbol: 'XXXBUSDT', reason: 'TOKENIZED_STOCK' },
        { spotSymbol: 'YYYBUSDT', reason: 'TOKENIZED_STOCK' },
      ]),
    );
    const classes = await db.instrument.findMany({ orderBy: { symbol: 'asc' } });
    expect(classes.map((i) => [i.symbol, i.assetClass])).toEqual([
      ['AAAUSDT', 'CRYPTO'],
      ['BBBUSDT', 'CRYPTO'],
      ['CCCUSDT', 'CRYPTO'],
      ['XXXBUSDT', 'TOKENIZED_STOCK'],
      ['YYYBUSDT', 'TOKENIZED_STOCK'],
    ]);
    expect((await db.ingestionRun.findMany({ orderBy: { id: 'asc' } })).map((r) => r.job)).toEqual([
      UNIVERSE_REFRESH_JOBS.CRYPTO,
      UNIVERSE_REFRESH_JOBS.TOKENIZED_STOCK,
    ]);

    // Nova seleção de ações não mexe na vigente das criptos.
    await refreshUniverse({ db, spot, now: NOW + 7 * 86_400_000, criteria: stock, limits }).catch(
      () => undefined,
    );
    expect((await activeUniverse(db, 'CRYPTO'))?.snapshotId).toBe(c.snapshotId);
  });

  it('o banco aceita só uma seleção vigente por seção', async () => {
    const make = (segment: 'CRYPTO' | 'TOKENIZED_STOCK') =>
      db.universeSnapshot.create({
        data: {
          asOf: new Date(NOW),
          criteria: {},
          exclusions: [],
          eligibleCount: 0,
          isActive: true,
          segment,
        },
      });
    await make('CRYPTO');
    await make('TOKENIZED_STOCK');
    await expect(make('TOKENIZED_STOCK')).rejects.toThrow();
  });
});
