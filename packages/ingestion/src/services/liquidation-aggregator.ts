import type { LiquidationStreamEvent } from '@cryptoradar/binance';
import type { PrismaClient } from '@cryptoradar/db';
import { addDecimal, maxDecimal, mulDecimal, truncateScale } from '../decimal-math.ts';
import {
  upsertLiquidationBucket,
  type LiquidationBucketDelta,
} from '../repositories/liquidations.ts';

const HOUR_MS = 3_600_000;
/** Escala de numeric(38,18) no banco. */
const DB_SCALE = 18;

/**
 * Agrega liquidações do stream `!forceOrder@arr` em buckets de 1h por lado.
 * A Binance envia só a maior liquidação por símbolo a cada 1s: o agregado é
 * uma AMOSTRA, não o total liquidado do mercado. Notional = preço médio ×
 * quantidade executada (aritmética decimal exata, truncada a 18 casas).
 */
export function createLiquidationAggregator(options: {
  db: PrismaClient;
  instrumentIdFor: (symbol: string) => number | undefined;
}) {
  const pending = new Map<string, LiquidationBucketDelta>();
  let ignored = 0;

  return {
    add(event: LiquidationStreamEvent): boolean {
      const instrumentId = options.instrumentIdFor(event.symbol);
      if (instrumentId === undefined) {
        ignored++;
        return false;
      }
      const bucketStart = Math.floor(event.tradeTime / HOUR_MS) * HOUR_MS;
      const quantity = event.filledAccumulatedQuantity;
      const notional = truncateScale(mulDecimal(event.averagePrice, quantity), DB_SCALE);
      const key = `${instrumentId}:${bucketStart}:${event.side}`;
      const current = pending.get(key);
      pending.set(
        key,
        current
          ? {
              ...current,
              eventCount: current.eventCount + 1,
              sumQuantity: addDecimal(current.sumQuantity, quantity),
              sumNotional: addDecimal(current.sumNotional, notional),
              maxNotional: maxDecimal(current.maxNotional, notional),
            }
          : {
              instrumentId,
              bucketStart,
              side: event.side,
              eventCount: 1,
              sumQuantity: quantity,
              sumNotional: notional,
              maxNotional: notional,
            },
      );
      return true;
    },

    /** Grava os agregados pendentes. Em caso de erro, os não gravados voltam para a fila. */
    async flush(): Promise<number> {
      const batch = [...pending.entries()];
      pending.clear();
      let written = 0;
      for (const [, delta] of batch) {
        try {
          await upsertLiquidationBucket(options.db, delta);
          written++;
        } catch (error) {
          for (const [k, d] of batch.slice(written)) {
            const again = pending.get(k);
            pending.set(k, again ? mergeDeltas(d, again) : d);
          }
          throw error;
        }
      }
      return written;
    },

    get pendingCount() {
      return pending.size;
    },
    get ignoredCount() {
      return ignored;
    },
  };
}

function mergeDeltas(a: LiquidationBucketDelta, b: LiquidationBucketDelta): LiquidationBucketDelta {
  return {
    ...a,
    eventCount: a.eventCount + b.eventCount,
    sumQuantity: addDecimal(a.sumQuantity, b.sumQuantity),
    sumNotional: addDecimal(a.sumNotional, b.sumNotional),
    maxNotional: maxDecimal(a.maxNotional, b.maxNotional),
  };
}

export type LiquidationAggregator = ReturnType<typeof createLiquidationAggregator>;
