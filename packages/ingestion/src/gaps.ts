export interface TimeRange {
  /** openTime do primeiro candle ausente. */
  from: number;
  /** openTime do último candle ausente. */
  to: number;
  missing: number;
}

/**
 * Encontra candles ausentes entre `from` e `to` (inclusive, ambos openTime
 * alinhados) dada a lista ordenada de openTimes existentes. Função pura.
 */
export function findMissingRanges(
  openTimes: readonly number[],
  stepMs: number,
  from: number,
  to: number,
): TimeRange[] {
  if (to < from) return [];
  const ranges: TimeRange[] = [];
  let expected = from;
  const push = (start: number, endInclusive: number) => {
    if (endInclusive >= start) {
      ranges.push({ from: start, to: endInclusive, missing: (endInclusive - start) / stepMs + 1 });
    }
  };
  for (const t of openTimes) {
    if (t < from) continue;
    if (t > to) break;
    if (t > expected) push(expected, t - stepMs);
    expected = Math.max(expected, t + stepMs);
  }
  push(expected, to);
  return ranges;
}
