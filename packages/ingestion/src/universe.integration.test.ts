import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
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
