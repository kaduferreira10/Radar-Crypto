import {
  assessUniverseChange,
  collectUniverse,
  DEFAULT_SANITY_LIMITS,
  DEFAULT_STOCK_SANITY_LIMITS,
  DEFAULT_UNIVERSE_CRITERIA,
  type SpotMarketClient,
  type UniverseChanges,
  type UniverseCriteria,
  type UniverseSanityLimits,
  type UniverseSegment,
  type UsdmMarketClient,
} from '@cryptoradar/binance';
import type { PrismaClient } from '@cryptoradar/db';
import { syncInstruments } from '../repositories/instruments.ts';
import { IngestionRunError, withIngestionRun } from '../repositories/runs.ts';
import {
  activeUniverse,
  knownFirstDailyOpenTimes,
  saveUniverseSnapshot,
} from '../repositories/universe.ts';

/** Nome do job em ingestion_run por seção (lido também pelo painel do administrador). */
export const UNIVERSE_REFRESH_JOBS = {
  CRYPTO: 'universe:refresh',
  TOKENIZED_STOCK: 'universe:refresh:stocks',
} as const satisfies Record<UniverseSegment, string>;
/** Seleção das criptomoedas (nome mantido por compatibilidade). */
export const UNIVERSE_REFRESH_JOB = UNIVERSE_REFRESH_JOBS.CRYPTO;

/** Seleção recusada pelas travas de sanidade: a vigente continua valendo. */
export class UniverseChangeRejectedError extends IngestionRunError {
  override name = 'UniverseChangeRejectedError';
}

export interface UniversePair {
  spot: { id: number; symbol: string };
  usdm: { id: number; symbol: string } | null;
}

export interface UniverseRefreshResult {
  snapshotId: number;
  method: 'SPOT_ONLY' | 'SPOT_WITH_PERPETUAL';
  changes: UniverseChanges;
  /** Membros na ordem do ranking, já com os instrumentos sincronizados. */
  pairs: UniversePair[];
}

/**
 * Seleciona o universo com dados públicos do Spot (Futures só associado, se
 * disponível), aplica as travas de sanidade e grava a nova seleção como
 * vigente. Se algo falhar ou a seleção for recusada, nada é gravado além do
 * registro da execução, e a seleção vigente continua valendo.
 */
export async function refreshUniverse(options: {
  db: PrismaClient;
  spot: SpotMarketClient;
  usdm?: UsdmMarketClient | undefined;
  now: number;
  criteria?: UniverseCriteria;
  limits?: UniverseSanityLimits;
}): Promise<UniverseRefreshResult> {
  const { db, spot, usdm } = options;
  const criteria = options.criteria ?? DEFAULT_UNIVERSE_CRITERIA;
  const limits =
    options.limits ??
    (criteria.segment === 'CRYPTO' ? DEFAULT_SANITY_LIMITS : DEFAULT_STOCK_SANITY_LIMITS);
  const segment = criteria.segment;
  return withIngestionRun(db, UNIVERSE_REFRESH_JOBS[segment], async () => {
    const previous = (await activeUniverse(db, segment))?.members.map((m) => m.spot.symbol) ?? [];
    const selection = await collectUniverse({
      spot,
      // Ações tokenizadas não usam Futures (proposta 0008, S5).
      usdm: segment === 'CRYPTO' ? usdm : undefined,
      now: options.now,
      criteria,
      previousMembers: previous,
      knownFirstDailyOpenTime: await knownFirstDailyOpenTimes(db),
    });
    const summary = {
      segment,
      criteriaVersion: criteria.version,
      method: selection.method,
      eligible: selection.eligibleCount,
      members: selection.members.length,
      spotWeight: selection.stats.spotWeight,
      perpetualUnavailable: selection.stats.perpetualUnavailable,
    };
    const assessment = assessUniverseChange(previous, selection, limits);
    if (!assessment.ok) {
      throw new UniverseChangeRejectedError(
        `seleção recusada: ${assessment.problems.join('; ')}`,
        JSON.parse(
          JSON.stringify({
            ...summary,
            problems: assessment.problems,
            changes: assessment.changes,
          }),
        ),
      );
    }

    const syncedAt = new Date(options.now);
    const spotInfo = await spot.exchangeInfo();
    const spotSynced = await syncInstruments(
      db,
      'SPOT',
      spotInfo.symbols,
      new Set(selection.members.map((m) => m.spotSymbol)),
      syncedAt,
      segment,
    );
    const perpetuals = new Set(selection.members.flatMap((m) => m.usdmSymbol ?? []));
    const usdmSynced =
      usdm && perpetuals.size > 0
        ? await syncInstruments(
            db,
            'USDM',
            (await usdm.exchangeInfo()).symbols,
            perpetuals,
            syncedAt,
          )
        : { instruments: [], missing: [] };
    const ids = {
      spot: new Map(spotSynced.instruments.map((i) => [i.symbol, i.id])),
      usdm: new Map(usdmSynced.instruments.map((i) => [i.symbol, i.id])),
    };
    // Um par que sumiu entre a seleção e a sincronização faz saveUniverseSnapshot
    // recusar tudo; a próxima tentativa refaz a seleção do zero.
    const { snapshotId, changes } = await saveUniverseSnapshot(db, selection, ids);
    const pairs = selection.members.map((m) => ({
      spot: { id: ids.spot.get(m.spotSymbol)!, symbol: m.spotSymbol },
      usdm:
        m.usdmSymbol === null ? null : { id: ids.usdm.get(m.usdmSymbol)!, symbol: m.usdmSymbol },
    }));
    return {
      itemsWritten: selection.members.length,
      details: JSON.parse(
        JSON.stringify({
          ...summary,
          snapshotId,
          added: changes.added,
          removed: changes.removed,
        }),
      ),
      snapshotId,
      method: selection.method,
      changes,
      pairs,
    };
  });
}
