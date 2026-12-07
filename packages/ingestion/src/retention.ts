import type { Interval } from '@cryptoradar/core';

/** Janelas de retenção em dias (null = sem expurgo). Proposta 0001, aprovada. */
export interface RetentionPolicy {
  candles: Record<Interval, number | null>;
  openInterestDays: number;
  longShortDays: number;
  fundingDays: number;
  liquidationDays: number;
  /** Execuções de ingestão e lacunas resolvidas. */
  auditDays: number;
}

export const DEFAULT_RETENTION: RetentionPolicy = {
  candles: { '15m': 30, '1h': 90, '4h': 365, '1d': 1095, '1w': null },
  openInterestDays: 180,
  longShortDays: 180,
  fundingDays: 1095,
  liquidationDays: 90,
  auditDays: 365,
};

export const DAY_MS = 86_400_000;
