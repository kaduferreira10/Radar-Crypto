import type { Strategy } from '@cryptoradar/core';
import type { PrismaClient } from '@cryptoradar/db';

const DAY_MS = 86_400_000;

/** Retenção do histórico de análises (E7). null = sem expurgo. */
export const ANALYSIS_RETENTION_DAYS: Record<Strategy, number | null> = {
  DAY_TRADE: 30,
  SWING_TRADE: 90,
  POSITION_TRADE: null,
};

/**
 * Expurga análises fora da janela (em lotes) e ciclos antigos que não têm
 * mais análises. As contagens dos ciclos preservam o registro de que a
 * análise foi executada.
 */
export async function applyAnalysisRetention(
  db: PrismaClient,
  now: number,
  options: { runAuditDays: number; retention?: Record<Strategy, number | null> } = {
    runAuditDays: 365,
  },
): Promise<Record<string, number>> {
  const retention = options.retention ?? ANALYSIS_RETENTION_DAYS;
  const deleted: Record<string, number> = {};
  for (const [strategy, days] of Object.entries(retention) as [Strategy, number | null][]) {
    if (days === null) continue;
    let total = 0;
    for (;;) {
      const n = await db.$executeRaw`
        DELETE FROM "cryptoradar"."analysis" WHERE ctid IN (
          SELECT ctid FROM "cryptoradar"."analysis"
          WHERE "strategy" = ${strategy}::"cryptoradar"."Strategy" AND "as_of" < ${new Date(now - days * DAY_MS)}
          LIMIT 5000)`;
      total += n;
      if (n < 5000) break;
    }
    deleted[`analysis_${strategy}`] = total;
  }
  deleted.analysis_run = await db.$executeRaw`
    DELETE FROM "cryptoradar"."analysis_run" r
    WHERE r."started_at" < ${new Date(now - options.runAuditDays * DAY_MS)}
      AND NOT EXISTS (SELECT 1 FROM "cryptoradar"."analysis" a WHERE a."run_id" = r."id")`;
  return deleted;
}
