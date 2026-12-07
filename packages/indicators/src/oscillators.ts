import { emaOfMaybe, ema, wilder } from './moving-averages.ts';
import { assertFinite, assertPeriod, type MaybeSeries, type Series } from './series.ts';

/**
 * RSI de Wilder (padrão 14). Variações a partir do 2º fechamento; primeira
 * média = SMA de `period` variações; depois suavização de Wilder.
 * Disponível a partir do índice `period`. Sem perdas ⇒ 100; sem ganhos ⇒ 0;
 * série completamente parada ⇒ 50 (sem evidência para nenhum lado).
 */
export function rsi(closes: Series, period = 14): MaybeSeries {
  assertPeriod(period);
  assertFinite(closes, 'fechamentos');
  const out: MaybeSeries = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  const gains: number[] = [];
  const losses: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const change = closes[i]! - closes[i - 1]!;
    gains.push(Math.max(change, 0));
    losses.push(Math.max(-change, 0));
  }
  const avgGain = wilder(gains, period);
  const avgLoss = wilder(losses, period);
  for (let i = 0; i < gains.length; i++) {
    const g = avgGain[i];
    const l = avgLoss[i];
    if (g === null || l === null || g === undefined || l === undefined) continue;
    out[i + 1] = l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l);
  }
  return out;
}

export interface MacdPoint {
  macd: number;
  signal: number;
  histogram: number;
}

/**
 * MACD (padrão 12, 26, 9): linha = EMA(rápida) − EMA(lenta); sinal = EMA da
 * linha; histograma = linha − sinal. Disponível a partir do índice
 * slow-1 + signal-1.
 */
export function macd(closes: Series, fast = 12, slow = 26, signal = 9): (MacdPoint | null)[] {
  if (fast >= slow) throw new RangeError('período rápido deve ser menor que o lento');
  const f = ema(closes, fast);
  const s = ema(closes, slow);
  const line: MaybeSeries = f.map((v, i) => (v === null || s[i] === null ? null : v - s[i]!));
  const sig = emaOfMaybe(line, signal);
  return line.map((m, i) => {
    const sv = sig[i];
    return m === null || sv === null || sv === undefined
      ? null
      : { macd: m, signal: sv, histogram: m - sv };
  });
}
