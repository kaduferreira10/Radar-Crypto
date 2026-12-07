import { assertBars, atr, type Bar } from './volatility.ts';

export interface PriceLevel {
  /** Média dos pivôs agrupados. */
  price: number;
  /** Quantos pivôs (topos/fundos) formam o nível. */
  touches: number;
  /** Índice do pivô mais recente do grupo. */
  lastIndex: number;
}

export interface LevelsOptions {
  /** Candles de cada lado para confirmar um pivô (padrão 3). */
  pivotWindow?: number;
  /** Quantos candles recentes considerar (padrão 200). */
  lookback?: number;
  /** Pivôs a até `tolerance × ATR` uns dos outros formam o mesmo nível (padrão 0,5). */
  atrTolerance?: number;
  atrPeriod?: number;
  /** Máximo de níveis devolvidos de cada lado (padrão 3). */
  maxLevels?: number;
}

export interface Levels {
  supports: PriceLevel[];
  resistances: PriceLevel[];
}

/**
 * Suportes e resistências ESTIMADOS a partir de pivôs (topos e fundos locais
 * confirmados por `pivotWindow` candles de cada lado), agrupados por
 * proximidade medida em ATR. São referências técnicas aproximadas, não
 * preços garantidos. null quando não há histórico para o ATR.
 */
export function supportResistance(
  bars: readonly Bar[],
  options: LevelsOptions = {},
): Levels | null {
  const k = options.pivotWindow ?? 3;
  const lookback = options.lookback ?? 200;
  const tolerance = options.atrTolerance ?? 0.5;
  const maxLevels = options.maxLevels ?? 3;
  assertBars(bars);
  const currentAtr = atr(bars, options.atrPeriod ?? 14).at(-1);
  const lastBar = bars.at(-1);
  if (currentAtr === null || currentAtr === undefined || !lastBar) return null;

  const start = Math.max(k, bars.length - lookback);
  const pivots: { price: number; index: number }[] = [];
  for (let i = start; i < bars.length - k; i++) {
    const bar = bars[i]!;
    let isHigh = true;
    let isLow = true;
    for (let j = i - k; j <= i + k && (isHigh || isLow); j++) {
      if (j === i) continue;
      const other = bars[j]!;
      // Estrito à esquerda, não estrito à direita: evita pivôs duplicados em empates.
      if (j < i ? other.high >= bar.high : other.high > bar.high) isHigh = false;
      if (j < i ? other.low <= bar.low : other.low < bar.low) isLow = false;
    }
    if (isHigh) pivots.push({ price: bar.high, index: i });
    if (isLow) pivots.push({ price: bar.low, index: i });
  }

  pivots.sort((a, b) => a.price - b.price || a.index - b.index);
  const clusters: { sum: number; touches: number; lastIndex: number }[] = [];
  for (const p of pivots) {
    const c = clusters.at(-1);
    if (c && p.price - c.sum / c.touches <= tolerance * currentAtr) {
      c.sum += p.price;
      c.touches++;
      c.lastIndex = Math.max(c.lastIndex, p.index);
    } else {
      clusters.push({ sum: p.price, touches: 1, lastIndex: p.index });
    }
  }
  const levels = clusters.map((c) => ({
    price: c.sum / c.touches,
    touches: c.touches,
    lastIndex: c.lastIndex,
  }));
  const close = lastBar.close;
  return {
    supports: levels
      .filter((l) => l.price < close)
      .sort((a, b) => b.price - a.price)
      .slice(0, maxLevels),
    resistances: levels
      .filter((l) => l.price > close)
      .sort((a, b) => a.price - b.price)
      .slice(0, maxLevels),
  };
}
