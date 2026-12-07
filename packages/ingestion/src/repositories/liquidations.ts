import type { PrismaClient } from '@cryptoradar/db';

export interface LiquidationBucketDelta {
  instrumentId: number;
  bucketStart: number;
  side: 'BUY' | 'SELL';
  eventCount: number;
  sumQuantity: string;
  sumNotional: string;
  maxNotional: string;
}

/**
 * Soma um agregado parcial ao bucket existente (ou cria). Atômico por linha:
 * ON CONFLICT ... DO UPDATE com incremento, seguro para flushes repetidos.
 */
export async function upsertLiquidationBucket(
  db: PrismaClient,
  d: LiquidationBucketDelta,
): Promise<void> {
  await db.$executeRaw`
    INSERT INTO "cryptoradar"."liquidation_bucket"
      ("instrument_id", "bucket_start", "side", "event_count", "sum_quantity", "sum_notional", "max_notional", "updated_at")
    VALUES (${d.instrumentId}, ${new Date(d.bucketStart)}, ${d.side}::"cryptoradar"."LiquidationSide",
            ${d.eventCount}, ${d.sumQuantity}::numeric, ${d.sumNotional}::numeric, ${d.maxNotional}::numeric, now())
    ON CONFLICT ("instrument_id", "bucket_start", "side") DO UPDATE SET
      "event_count"  = "liquidation_bucket"."event_count" + EXCLUDED."event_count",
      "sum_quantity" = "liquidation_bucket"."sum_quantity" + EXCLUDED."sum_quantity",
      "sum_notional" = "liquidation_bucket"."sum_notional" + EXCLUDED."sum_notional",
      "max_notional" = GREATEST("liquidation_bucket"."max_notional", EXCLUDED."max_notional"),
      "updated_at"   = now()`;
}
