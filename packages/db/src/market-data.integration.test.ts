import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { describeDatabaseUrl } from '@cryptoradar/config';
import { createPrismaClient } from './client.ts';

// Dados SINTÉTICOS (ativos fictícios, valores inventados): só exercitam o schema.

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) throw new Error('TEST_DATABASE_URL não definida: veja docs/development.md');
if (describeDatabaseUrl(testDatabaseUrl).kind !== 'local') {
  throw new Error('TEST_DATABASE_URL deve apontar para um PostgreSQL local');
}

const db = createPrismaClient({ databaseUrl: testDatabaseUrl });
afterAll(() => db.$disconnect());

const T0 = new Date(Date.UTC(2026, 0, 1));

beforeEach(async () => {
  // Limpeza apenas do banco de teste local (protegido pela trava acima).
  await db.$executeRawUnsafe(`
    TRUNCATE cryptoradar.analysis, cryptoradar.analysis_run, cryptoradar.engine_config, cryptoradar.universe_member, cryptoradar.universe_snapshot, cryptoradar.candle,
      cryptoradar.funding_rate, cryptoradar.open_interest_stat, cryptoradar.long_short_ratio,
      cryptoradar.liquidation_bucket, cryptoradar.data_gap, cryptoradar.ingestion_run,
      cryptoradar.worker_heartbeat, cryptoradar.instrument RESTART IDENTITY`);
});

const instrument = (symbol = 'AAAUSDT', market: 'SPOT' | 'USDM' = 'SPOT') =>
  db.instrument.create({
    data: {
      market,
      symbol,
      baseAsset: 'AAA',
      quoteAsset: 'USDT',
      status: 'TRADING',
      lastSyncedAt: T0,
    },
  });

const candleData = (instrumentId: number, overrides: Record<string, unknown> = {}) => ({
  instrumentId,
  interval: 'M15' as const,
  openTime: T0,
  open: '1.00000000',
  high: '1.20000000',
  low: '0.90000000',
  close: '1.10000000',
  volume: '1000',
  quoteVolume: '1050',
  trades: 10,
  takerBuyBaseVolume: '400',
  takerBuyQuoteVolume: '420',
  source: 'REST' as const,
  ...overrides,
});

describe('schema cryptoradar (migração aplicada no PostgreSQL local)', () => {
  it('todas as tabelas estão no schema cryptoradar e nenhuma no public', async () => {
    const rows = await db.$queryRaw<{ table_schema: string; table_name: string }[]>`
      SELECT table_schema, table_name FROM information_schema.tables
      WHERE table_schema IN ('public', 'cryptoradar') ORDER BY table_name`;
    expect(rows.filter((r) => r.table_schema === 'public')).toEqual([]);
    expect(rows.map((r) => r.table_name)).toEqual(
      expect.arrayContaining(['_prisma_migrations', 'candle', 'instrument', 'universe_snapshot']),
    );
  });

  it('preserva decimais exatos de ponta a ponta (sem float)', async () => {
    const { id } = await instrument();
    await db.candle.create({
      data: candleData(id, {
        open: '0.000000012345678901',
        high: '0.000000012345678902',
        low: '0.000000012345678900',
        close: '0.000000012345678901',
        quoteVolume: '123456789012345678.123456789012345678',
      }),
    });
    const stored = await db.candle.findFirstOrThrow();
    expect(stored.open.toFixed()).toBe('0.000000012345678901');
    expect(stored.quoteVolume.toFixed()).toBe('123456789012345678.123456789012345678');
    expect(stored.interval).toBe('M15');
    const [raw] = await db.$queryRaw<{ interval: string }[]>`
      SELECT interval::text FROM cryptoradar.candle`;
    expect(raw?.interval).toBe('15m');
  });

  it.each([
    // high < low também tira open/close da faixa: qualquer CHECK do candle pode ser o reportado.
    ['high < low', { high: '0.8' }, /candle_(high_low|open_range|close_range)/],
    ['close acima da máxima', { close: '1.3' }, /candle_close_range/],
    ['taker maior que o volume', { takerBuyBaseVolume: '1001' }, /candle_taker_base/],
    ['valor negativo', { trades: -1 }, /candle_non_negative/],
  ])('rejeita candle incoerente: %s', async (_name, overrides, constraint) => {
    const { id } = await instrument();
    await expect(db.candle.create({ data: candleData(id, overrides) })).rejects.toThrow(constraint);
  });

  it('chave natural impede candle duplicado e upsert é idempotente', async () => {
    const { id } = await instrument();
    await db.candle.create({ data: candleData(id) });
    await expect(db.candle.create({ data: candleData(id) })).rejects.toThrow();
    const key = {
      instrumentId_interval_openTime: { instrumentId: id, interval: 'M15' as const, openTime: T0 },
    };
    for (let i = 0; i < 2; i++) {
      await db.candle.upsert({ where: key, create: candleData(id), update: { close: '1.15' } });
    }
    expect(await db.candle.count()).toBe(1);
  });

  it('não apaga em cascata: instrumento com dados não pode ser removido', async () => {
    const { id } = await instrument();
    await db.candle.create({ data: candleData(id) });
    await expect(db.instrument.delete({ where: { id } })).rejects.toThrow();
  });

  it('mesmo símbolo pode existir em mercados diferentes, mas não repetido no mesmo', async () => {
    await instrument('AAAUSDT', 'SPOT');
    await instrument('AAAUSDT', 'USDM');
    await expect(instrument('AAAUSDT', 'SPOT')).rejects.toThrow();
  });

  it('permite no máximo um snapshot de universo ativo', async () => {
    const snapshot = (isActive: boolean) =>
      db.universeSnapshot.create({
        data: { asOf: T0, criteria: {}, exclusions: [], eligibleCount: 0, isActive },
      });
    await snapshot(true);
    await snapshot(false);
    await expect(snapshot(true)).rejects.toThrow();
  });

  it('valida o intervalo de uma lacuna', async () => {
    const { id } = await instrument();
    await expect(
      db.dataGap.create({
        data: {
          instrumentId: id,
          series: 'candle',
          fromTime: T0,
          toTime: new Date(T0.getTime() - 1),
        },
      }),
    ).rejects.toThrow('data_gap_range');
  });
});
