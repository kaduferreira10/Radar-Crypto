import type { PrismaClient } from '@cryptoradar/db';
import { applyRetention, databaseSizeBytes } from '../repositories/maintenance.ts';
import type { RetentionPolicy } from '../retention.ts';

export type StorageLevel = 'ok' | 'warning' | 'critical';

export interface StorageStatus {
  bytes: number;
  limitBytes: number;
  ratio: number;
  level: StorageLevel;
}

/** Limiares de alerta sobre o limite do plano (Free = 500 MB). */
export const STORAGE_THRESHOLDS = { warning: 0.7, critical: 0.85 } as const;

export function classifyStorage(bytes: number, limitBytes: number): StorageStatus {
  const ratio = bytes / limitBytes;
  const level: StorageLevel =
    ratio >= STORAGE_THRESHOLDS.critical
      ? 'critical'
      : ratio >= STORAGE_THRESHOLDS.warning
        ? 'warning'
        : 'ok';
  return { bytes, limitBytes, ratio, level };
}

export async function checkStorage(db: PrismaClient, limitBytes: number): Promise<StorageStatus> {
  return classifyStorage(await databaseSizeBytes(db), limitBytes);
}

export async function runRetention(db: PrismaClient, policy: RetentionPolicy, now: number) {
  const deleted = await applyRetention(db, policy, now);
  const total = Object.values(deleted).reduce((a, b) => a + b, 0);
  return { deleted, total };
}
