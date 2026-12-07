import { INTERVAL_MS, type Interval } from '@cryptoradar/core';
import { KlineInterval } from '@cryptoradar/db';

/** Conversão entre o nome da Binance ('15m') e o enum do Prisma ('M15'). */
const TO_DB = {
  '15m': KlineInterval.M15,
  '1h': KlineInterval.H1,
  '4h': KlineInterval.H4,
  '1d': KlineInterval.D1,
  '1w': KlineInterval.W1,
} as const satisfies Record<Interval, KlineInterval>;

export function toDbInterval(interval: Interval): KlineInterval {
  return TO_DB[interval];
}

export function fromDbInterval(value: KlineInterval): Interval {
  const entry = Object.entries(TO_DB).find(([, v]) => v === value);
  if (!entry) throw new RangeError('intervalo desconhecido');
  return entry[0] as Interval;
}

/** Início do candle que contém `epochMs` (intervalos alinhados ao epoch; 1w ancorado na segunda-feira). */
export function alignDown(epochMs: number, interval: Interval): number {
  const duration = INTERVAL_MS[interval];
  // Semanas da Binance começam na segunda 00:00 UTC; 1970-01-05 foi uma segunda.
  const offset = interval === '1w' ? 4 * 86_400_000 : 0;
  return Math.floor((epochMs - offset) / duration) * duration + offset;
}

/** Primeiro openTime alinhado >= `epochMs` (início da janela de retenção). */
export function alignUp(epochMs: number, interval: Interval): number {
  const down = alignDown(epochMs, interval);
  return down === epochMs ? down : down + INTERVAL_MS[interval];
}
