import { ema, sma } from './moving-averages.ts';
import { macd, rsi, type MacdPoint } from './oscillators.ts';
import { last } from './series.ts';
import { supportResistance, type Levels } from './levels.ts';
import { assertBars, atr, bollinger, type BollingerPoint } from './volatility.ts';
import { relativeVolume } from './volume.ts';

export interface Candle {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** Parâmetros dos indicadores (fazem parte da versão do motor). */
export const INDICATOR_PARAMS = {
  emaPeriods: [9, 21, 50, 200],
  smaPeriods: [50, 200],
  rsiPeriod: 14,
  macd: { fast: 12, slow: 26, signal: 9 },
  bollinger: { period: 20, multiplier: 2 },
  atrPeriod: 14,
  relativeVolumePeriod: 20,
  levels: { pivotWindow: 3, lookback: 200, atrTolerance: 0.5, maxLevels: 3 },
} as const;

/**
 * Histórico mínimo para considerar uma média/oscilador confiável. Médias
 * exponenciais e de Wilder dependem da semente: exigimos ~3× o período
 * (com teto) antes de publicar o valor. Abaixo disso o indicador é
 * INDISPONÍVEL, nunca estimado.
 */
export function minBarsFor(period: number): number {
  return Math.max(period, Math.min(3 * period, period + 250));
}

export interface IndicatorSnapshot {
  barsUsed: number;
  close: number;
  ema: Record<number, number | null>;
  sma: Record<number, number | null>;
  rsi: number | null;
  macd: MacdPoint | null;
  /** Histograma do candle anterior (para detectar virada). */
  macdPrevHistogram: number | null;
  bollinger: BollingerPoint | null;
  atr: number | null;
  /** ATR como fração do fechamento. */
  atrPercent: number | null;
  relativeVolume: number | null;
  levels: Levels | null;
}

/** Valores dos indicadores no ÚLTIMO candle da série (que deve estar fechado). */
export function computeSnapshot(candles: readonly Candle[]): IndicatorSnapshot {
  if (candles.length === 0) throw new RangeError('série vazia');
  assertBars(candles);
  const n = candles.length;
  const closes = candles.map((c) => c.close);
  const p = INDICATOR_PARAMS;
  const ok = (period: number) => n >= minBarsFor(period);

  const emaValues: Record<number, number | null> = {};
  for (const period of p.emaPeriods)
    emaValues[period] = ok(period) ? last(ema(closes, period)) : null;
  const smaValues: Record<number, number | null> = {};
  for (const period of p.smaPeriods)
    smaValues[period] = n >= period ? last(sma(closes, period)) : null;

  const macdSeries = ok(p.macd.slow + p.macd.signal)
    ? macd(closes, p.macd.fast, p.macd.slow, p.macd.signal)
    : [];
  const atrValue = ok(p.atrPeriod) ? last(atr(candles, p.atrPeriod)) : null;
  const close = closes[n - 1]!;

  return {
    barsUsed: n,
    close,
    ema: emaValues,
    sma: smaValues,
    rsi: ok(p.rsiPeriod + 1) ? last(rsi(closes, p.rsiPeriod)) : null,
    macd: macdSeries.at(-1) ?? null,
    macdPrevHistogram: macdSeries.at(-2)?.histogram ?? null,
    bollinger: bollinger(closes, p.bollinger.period, p.bollinger.multiplier).at(-1) ?? null,
    atr: atrValue,
    atrPercent: atrValue === null || close === 0 ? null : atrValue / close,
    relativeVolume:
      relativeVolume(
        candles.map((c) => c.volume),
        p.relativeVolumePeriod,
      ).at(-1) ?? null,
    levels: ok(p.atrPeriod) ? supportResistance(candles, p.levels) : null,
  };
}
