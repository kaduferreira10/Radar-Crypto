import { INTERVALS_FOR_RETENTION } from '../retention-order.ts';
import type { PrismaClient } from '@cryptoradar/db';
import { DAY_MS, type RetentionPolicy } from '../retention.ts';

const BATCH = 5000;

async function deleteInBatches(
  db: PrismaClient,
  sql: string,
  ...params: unknown[]
): Promise<number> {
  let total = 0;
  for (;;) {
    const deleted = await db.$executeRawUnsafe(sql, ...params, BATCH);
    total += deleted;
    if (deleted < BATCH) return total;
  }
}

/**
 * Expurga dados mais antigos que as janelas de retenção, em lotes pequenos
 * (não trava tabelas). Nunca toca dados dentro da janela nem lacunas abertas.
 * As instruções SQL são fixas; só datas e enums entram como parâmetros.
 */
export async function applyRetention(
  db: PrismaClient,
  policy: RetentionPolicy,
  now: number,
): Promise<Record<string, number>> {
  const cutoff = (days: number) => new Date(now - days * DAY_MS);
  const deleted: Record<string, number> = {};

  for (const interval of INTERVALS_FOR_RETENTION) {
    const days = policy.candles[interval];
    if (days === null) continue;
    deleted[`candle_${interval}`] = await deleteInBatches(
      db,
      `DELETE FROM "cryptoradar"."candle" WHERE ctid IN (
         SELECT ctid FROM "cryptoradar"."candle"
         WHERE "interval" = $1::"cryptoradar"."KlineInterval" AND "open_time" < $2 LIMIT $3)`,
      interval, // valor do enum no banco ('15m', '1h', ...), não o nome Prisma
      cutoff(days),
    );
  }
  const simple: [string, string, string, number][] = [
    ['open_interest_stat', 'open_interest_stat', 'period_end', policy.openInterestDays],
    ['long_short_ratio', 'long_short_ratio', 'period_end', policy.longShortDays],
    ['funding_rate', 'funding_rate', 'funding_time', policy.fundingDays],
    ['liquidation_bucket', 'liquidation_bucket', 'bucket_start', policy.liquidationDays],
    ['ingestion_run', 'ingestion_run', 'started_at', policy.auditDays],
  ];
  for (const [key, table, column, days] of simple) {
    deleted[key] = await deleteInBatches(
      db,
      `DELETE FROM "cryptoradar"."${table}" WHERE ctid IN (
         SELECT ctid FROM "cryptoradar"."${table}" WHERE "${column}" < $1 LIMIT $2)`,
      cutoff(days),
    );
  }
  deleted.data_gap_resolved = await deleteInBatches(
    db,
    `DELETE FROM "cryptoradar"."data_gap" WHERE ctid IN (
       SELECT ctid FROM "cryptoradar"."data_gap"
       WHERE "status" <> 'OPEN' AND "resolved_at" < $1 LIMIT $2)`,
    cutoff(policy.auditDays),
  );
  return deleted;
}

export async function databaseSizeBytes(db: PrismaClient): Promise<number> {
  const [row] = await db.$queryRaw<
    { size: bigint }[]
  >`SELECT pg_database_size(current_database()) AS size`;
  return Number(row?.size ?? 0);
}
