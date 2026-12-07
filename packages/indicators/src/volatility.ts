import { sma, wilder } from './moving-averages.ts';
import { assertFinite, assertPeriod, type MaybeSeries, type Series } from './series.ts';

export interface BollingerPoint {
  middle: number;
  upper: number;
  lower: number;
  /** (upper − lower) / middle. */
  bandwidth: number;
  /** Posição do fechamento entre as bandas (0 = inferior, 1 = superior). null se as bandas colapsarem. */
  percentB: number | null;
}

/** Bandas de Bollinger (padrão 20, 2): desvio-padrão POPULACIONAL, como definido por J. Bollinger. */
export function bollinger(closes: Series, period = 20, multiplier = 2): (BollingerPoint | null)[] {
  assertPeriod(period);
  const middle = sma(closes, period);
  return closes.map((close, i) => {
    const m = middle[i];
    if (m === null || m === undefined) return null;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j++) variance += (closes[j]! - m) ** 2;
    const sd = Math.sqrt(variance / period);
    const upper = m + multiplier * sd;
    const lower = m - multiplier * sd;
    return {
      middle: m,
      upper,
      lower,
      bandwidth: m === 0 ? 0 : (upper - lower) / m,
      percentB: upper === lower ? null : (close - lower) / (upper - lower),
    };
  });
}

export interface Bar {
  high: number;
  low: number;
  close: number;
}

/** True range; no primeiro candle (sem fechamento anterior) = high − low. */
export function trueRange(bars: readonly Bar[]): number[] {
  return bars.map((b, i) => {
    const range = b.high - b.low;
    if (i === 0) return range;
    const prev = bars[i - 1]!.close;
    return Math.max(range, Math.abs(b.high - prev), Math.abs(b.low - prev));
  });
}

/** ATR de Wilder (padrão 14). Disponível a partir do índice period-1. */
export function atr(bars: readonly Bar[], period = 14): MaybeSeries {
  assertPeriod(period);
  const tr = trueRange(bars);
  assertFinite(tr, 'true range');
  return wilder(tr, period);
}

export function assertBars(bars: readonly Bar[]): void {
  bars.forEach((b, i) => {
    if (![b.high, b.low, b.close].every(Number.isFinite) || b.high < b.low) {
      throw new RangeError(`candle inválido na posição ${i}`);
    }
  });
}

export type { Series };
