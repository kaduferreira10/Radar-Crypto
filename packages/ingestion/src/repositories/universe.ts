import {
  diffUniverse,
  type UniverseChanges,
  type UniverseResult,
  type UniverseSegment,
} from '@cryptoradar/binance';
import type { PrismaClient } from '@cryptoradar/db';

export interface ActiveUniverseMember {
  rank: number;
  spot: { id: number; symbol: string };
  /** null: moeda acompanhada só pelo Spot. */
  usdm: { id: number; symbol: string } | null;
}

/** Chave do lock que serializa gravações de seleção (pg_advisory_xact_lock). */
const UNIVERSE_LOCK_KEY = 7_007_002;

/**
 * Persiste uma seleção de universo e a torna a vigente, em uma transação.
 * Os instrumentos dos membros já devem existir (syncInstruments); o perpétuo é
 * opcional. Grava também o método, a diferença em relação à seleção vigente
 * anterior e a data do primeiro candle diário de cada par Spot escolhido.
 * O snapshot anterior permanece no histórico, apenas inativo.
 */
export async function saveUniverseSnapshot(
  db: PrismaClient,
  result: UniverseResult,
  instrumentIds: { spot: ReadonlyMap<string, number>; usdm: ReadonlyMap<string, number> },
): Promise<{ snapshotId: number; changes: UniverseChanges }> {
  const members = result.members.map((m) => {
    const spotId = instrumentIds.spot.get(m.spotSymbol);
    if (spotId === undefined) throw new Error(`instrumento Spot não sincronizado: ${m.spotSymbol}`);
    let usdmId: number | null = null;
    if (m.usdmSymbol !== null) {
      const id = instrumentIds.usdm.get(m.usdmSymbol);
      if (id === undefined) throw new Error(`perpétuo não sincronizado: ${m.usdmSymbol}`);
      usdmId = id;
    }
    return {
      rank: m.rank,
      spotInstrumentId: spotId,
      usdmInstrumentId: usdmId,
      medianQuoteVolume: m.medianQuoteVolume,
      firstDailyOpenTime: m.firstDailyOpenTime,
    };
  });
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${UNIVERSE_LOCK_KEY})`;
    const segment = result.criteria.segment;
    const previous = await tx.universeSnapshot.findFirst({
      where: { isActive: true, segment },
      select: { members: { select: { spot: { select: { symbol: true } } } } },
    });
    const changes = diffUniverse(previous?.members.map((m) => m.spot.symbol) ?? [], result);
    for (const m of members) {
      await tx.instrument.update({
        where: { id: m.spotInstrumentId },
        data: { firstDailyOpenTime: new Date(m.firstDailyOpenTime) },
      });
    }
    await tx.universeSnapshot.updateMany({
      where: { isActive: true, segment },
      data: { isActive: false },
    });
    const snapshot = await tx.universeSnapshot.create({
      data: {
        asOf: new Date(result.asOf),
        criteria: JSON.parse(JSON.stringify(result.criteria)),
        exclusions: JSON.parse(JSON.stringify(result.excluded)),
        eligibleCount: result.eligibleCount,
        method: result.method,
        segment,
        changes: JSON.parse(JSON.stringify(changes)),
        isActive: true,
        members: {
          create: members.map(({ firstDailyOpenTime: _, ...rest }) => rest),
        },
      },
      select: { id: true },
    });
    return { snapshotId: snapshot.id, changes };
  });
}

/**
 * Datas de primeiro candle diário já conhecidas (pares Spot), para passar a
 * `collectUniverse({ knownFirstDailyOpenTime })` e economizar chamadas.
 */
export async function knownFirstDailyOpenTimes(db: PrismaClient): Promise<Record<string, number>> {
  const rows = await db.instrument.findMany({
    where: { market: 'SPOT', firstDailyOpenTime: { not: null } },
    select: { symbol: true, firstDailyOpenTime: true },
  });
  return Object.fromEntries(rows.map((r) => [r.symbol, r.firstDailyOpenTime!.getTime()]));
}

export async function activeUniverse(
  db: PrismaClient,
  segment: UniverseSegment = 'CRYPTO',
): Promise<
  | { snapshotId: number; asOf: number; createdAt: number; members: ActiveUniverseMember[] }
  | undefined
> {
  const snapshot = await db.universeSnapshot.findFirst({
    where: { isActive: true, segment },
    include: {
      members: {
        orderBy: { rank: 'asc' },
        include: {
          spot: { select: { id: true, symbol: true } },
          perpetual: { select: { id: true, symbol: true } },
        },
      },
    },
  });
  if (!snapshot) return undefined;
  return {
    snapshotId: snapshot.id,
    asOf: snapshot.asOf.getTime(),
    createdAt: snapshot.createdAt.getTime(),
    members: snapshot.members.map((m) => ({ rank: m.rank, spot: m.spot, usdm: m.perpetual })),
  };
}
