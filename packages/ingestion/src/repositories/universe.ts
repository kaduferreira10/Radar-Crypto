import type { UniverseResult } from '@cryptoradar/binance';
import type { PrismaClient } from '@cryptoradar/db';

export interface ActiveUniverseMember {
  rank: number;
  spot: { id: number; symbol: string };
  usdm: { id: number; symbol: string };
}

/**
 * Persiste uma seleção de universo e a torna a vigente, em uma transação.
 * Os instrumentos dos membros já devem existir (syncInstruments). O snapshot
 * anterior permanece no histórico, apenas inativo.
 */
export async function saveUniverseSnapshot(
  db: PrismaClient,
  result: UniverseResult,
  instrumentIds: { spot: ReadonlyMap<string, number>; usdm: ReadonlyMap<string, number> },
): Promise<number> {
  const members = result.members.map((m) => {
    const spotId = instrumentIds.spot.get(m.spotSymbol);
    // O banco ainda exige perpétuo (etapa 2 da proposta 0007 torna opcional).
    if (m.usdmSymbol === null) {
      throw new Error(
        `${m.spotSymbol} sem perpétuo: o schema atual exige um (proposta 0007, etapa 2)`,
      );
    }
    const usdmId = instrumentIds.usdm.get(m.usdmSymbol);
    if (spotId === undefined || usdmId === undefined) {
      throw new Error(`instrumento não sincronizado para ${m.spotSymbol}/${m.usdmSymbol}`);
    }
    return {
      rank: m.rank,
      spotInstrumentId: spotId,
      usdmInstrumentId: usdmId,
      medianQuoteVolume: m.medianQuoteVolume,
    };
  });
  return db.$transaction(async (tx) => {
    await tx.universeSnapshot.updateMany({ where: { isActive: true }, data: { isActive: false } });
    const snapshot = await tx.universeSnapshot.create({
      data: {
        asOf: new Date(result.asOf),
        criteria: JSON.parse(JSON.stringify(result.criteria)),
        exclusions: JSON.parse(JSON.stringify(result.excluded)),
        eligibleCount: result.eligibleCount,
        isActive: true,
        members: { create: members },
      },
      select: { id: true },
    });
    return snapshot.id;
  });
}

export async function activeUniverse(
  db: PrismaClient,
): Promise<{ snapshotId: number; asOf: number; members: ActiveUniverseMember[] } | undefined> {
  const snapshot = await db.universeSnapshot.findFirst({
    where: { isActive: true },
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
    members: snapshot.members.map((m) => ({ rank: m.rank, spot: m.spot, usdm: m.perpetual })),
  };
}
