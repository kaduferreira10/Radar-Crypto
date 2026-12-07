import { assertFinite, assertPeriod, type MaybeSeries, type Series } from './series.ts';

/** Média móvel simples. Disponível a partir do índice period-1. */
export function sma(values: Series, period: number): MaybeSeries {
  assertPeriod(period);
  assertFinite(values);
  const out: MaybeSeries = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i]!;
    if (i >= period) sum -= values[i - period]!;
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/**
 * Média móvel exponencial, alfa = 2/(period+1), semeada com a SMA dos
 * primeiros `period` valores (disponível a partir do índice period-1).
 * A semente influencia o início da série; por isso o motor exige histórico
 * bem maior que o período (ver MIN_BARS).
 */
export function ema(values: Series, period: number): MaybeSeries {
  assertPeriod(period);
  assertFinite(values);
  const out: MaybeSeries = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const alpha = 2 / (period + 1);
  let prev = 0;
  for (let i = 0; i < period; i++) prev += values[i]!;
  prev /= period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = alpha * values[i]! + (1 - alpha) * prev;
    out[i] = prev;
  }
  return out;
}

/** EMA sobre uma série que já tem aquecimento (nulls no início). */
export function emaOfMaybe(values: MaybeSeries, period: number): MaybeSeries {
  const start = values.findIndex((v) => v !== null);
  const out: MaybeSeries = new Array(values.length).fill(null);
  if (start < 0) return out;
  const tail = values.slice(start) as number[];
  if (tail.some((v) => v === null)) throw new RangeError('série com lacuna após o aquecimento');
  ema(tail, period).forEach((v, i) => (out[start + i] = v));
  return out;
}

/**
 * Suavização de Wilder (RMA): primeira média = SMA de `period` valores,
 * depois prev + (x - prev)/period. Usada por RSI e ATR.
 */
export function wilder(values: Series, period: number): MaybeSeries {
  assertPeriod(period);
  const out: MaybeSeries = new Array(values.length).fill(null);
  if (values.length < period) return out;
  let prev = 0;
  for (let i = 0; i < period; i++) prev += values[i]!;
  prev /= period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = prev + (values[i]! - prev) / period;
    out[i] = prev;
  }
  return out;
}
