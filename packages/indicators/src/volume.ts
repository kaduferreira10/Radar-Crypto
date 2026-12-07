import { assertFinite, assertPeriod, type MaybeSeries, type Series } from './series.ts';

/**
 * Volume relativo: volume do candle ÷ média dos `period` candles ANTERIORES
 * (o atual não entra na média). Disponível a partir do índice `period`.
 * Média zero ⇒ null (não há base de comparação).
 */
export function relativeVolume(volumes: Series, period = 20): MaybeSeries {
  assertPeriod(period);
  assertFinite(volumes, 'volumes');
  const out: MaybeSeries = new Array(volumes.length).fill(null);
  let sum = 0;
  for (let i = 0; i < volumes.length; i++) {
    if (i >= period) {
      out[i] = sum === 0 ? null : volumes[i]! / (sum / period);
      sum -= volumes[i - period]!;
    }
    sum += volumes[i]!;
  }
  return out;
}
