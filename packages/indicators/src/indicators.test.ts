import { describe, expect, it } from 'vitest';
import { ema, sma, wilder } from './moving-averages.ts';
import { macd, rsi } from './oscillators.ts';
import { supportResistance } from './levels.ts';
import { computeSnapshot, minBarsFor } from './snapshot.ts';
import { atr, bollinger, trueRange } from './volatility.ts';
import { relativeVolume } from './volume.ts';

// Valores esperados calculados à mão a partir das definições (séries curtas e SINTÉTICAS).

const close = (a: (number | null)[], b: (number | null)[]) => {
  expect(a).toHaveLength(b.length);
  a.forEach((v, i) => (b[i] === null ? expect(v).toBeNull() : expect(v).toBeCloseTo(b[i]!, 10)));
};

describe('médias', () => {
  it('SMA', () => close(sma([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]));
  it('EMA semeada com SMA (alfa = 2/(n+1))', () =>
    close(ema([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]));
  it('EMA reage com alfa correto', () => close(ema([2, 2, 2, 6], 3), [null, null, 2, 4]));
  it('Wilder (RMA)', () => close(wilder([1, 2, 3, 4, 5], 3), [null, null, 2, 8 / 3, 31 / 9]));
  it('recusa período inválido e valores não finitos', () => {
    expect(() => sma([1, 2], 0)).toThrow(RangeError);
    expect(() => ema([1, Number.NaN], 1)).toThrow(RangeError);
  });
});

describe('RSI de Wilder', () => {
  it('caso calculado à mão', () => close(rsi([1, 2, 1, 2, 1], 2), [null, null, 50, 75, 37.5]));
  it('extremos e série parada', () => {
    expect(rsi([1, 2, 3, 4, 5], 2).at(-1)).toBe(100);
    expect(rsi([5, 4, 3, 2, 1], 2).at(-1)).toBe(0);
    expect(rsi([3, 3, 3, 3], 2).at(-1)).toBe(50);
  });
});

describe('MACD', () => {
  const series = Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i / 4) * 10 + i * 0.3);
  it('linha = EMA rápida − EMA lenta; histograma = linha − sinal', () => {
    const m = macd(series, 12, 26, 9);
    const f = ema(series, 12);
    const s = ema(series, 26);
    expect(m.findIndex((p) => p !== null)).toBe(25 + 8);
    const p = m.at(-1)!;
    expect(p.macd).toBeCloseTo(f.at(-1)! - s.at(-1)!, 10);
    expect(p.histogram).toBeCloseTo(p.macd - p.signal, 12);
  });
});

describe('volatilidade', () => {
  it('Bollinger com desvio populacional', () => {
    const b = bollinger([1, 2, 3, 4, 5], 5, 2).at(-1)!;
    expect(b.middle).toBe(3);
    expect(b.upper).toBeCloseTo(3 + 2 * Math.SQRT2, 12);
    expect(b.lower).toBeCloseTo(3 - 2 * Math.SQRT2, 12);
    expect(b.percentB).toBeCloseTo((5 - b.lower) / (b.upper - b.lower), 12);
  });
  it('true range e ATR', () => {
    const bars = [
      { high: 10, low: 8, close: 9 },
      { high: 12, low: 9, close: 11 },
      { high: 11, low: 7, close: 8 },
    ];
    expect(trueRange(bars)).toEqual([2, 3, 4]);
    close(atr(bars, 2), [null, 2.5, 3.25]);
  });
});

describe('volume relativo', () => {
  it('compara com a média dos candles anteriores (sem o atual)', () => {
    close(relativeVolume([1, 1, 1, 4, 0], 3), [null, null, null, 4, 0]);
    expect(relativeVolume([0, 0, 0, 5], 3).at(-1)).toBeNull();
  });
});

describe('suportes e resistências estimados', () => {
  // Oscila entre ~90 e ~110 com tendência nula, termina em 100.
  const bars = Array.from({ length: 80 }, (_, i) => {
    const mid = 100 + 10 * Math.sin((i * Math.PI) / 10);
    return { high: mid + 1, low: mid - 1, close: mid };
  });
  bars.push({ high: 101, low: 99, close: 100 });
  it('acha a resistência perto de 111 e o suporte perto de 89, com vários toques', () => {
    const levels = supportResistance(bars)!;
    expect(levels.resistances[0]!.price).toBeCloseTo(111, 0);
    expect(levels.supports[0]!.price).toBeCloseTo(89, 0);
    expect(levels.resistances[0]!.touches).toBeGreaterThanOrEqual(3);
  });
  it('indisponível sem histórico para o ATR', () => {
    expect(supportResistance(bars.slice(0, 5))).toBeNull();
  });
});

describe('snapshot', () => {
  const candles = (n: number) =>
    Array.from({ length: n }, (_, i) => {
      const c = 100 + i * 0.1 + Math.sin(i / 5);
      return { open: c, high: c + 1, low: c - 1, close: c, volume: 10 + (i % 7) };
    });
  it('indicadores sem histórico suficiente ficam INDISPONÍVEIS (null), nunca estimados', () => {
    const s = computeSnapshot(candles(100));
    expect(s.ema[9]).not.toBeNull();
    expect(s.ema[21]).not.toBeNull(); // precisa de 63
    expect(s.ema[50]).toBeNull(); // precisa de 150
    expect(s.ema[200]).toBeNull();
    expect(s.sma[200]).toBeNull();
    expect(minBarsFor(200)).toBe(450);
  });
  it('com histórico longo, tudo disponível', () => {
    const s = computeSnapshot(candles(500));
    expect(Object.values(s.ema).every((v) => v !== null)).toBe(true);
    expect(s.rsi).not.toBeNull();
    expect(s.macd).not.toBeNull();
    expect(s.atrPercent).toBeGreaterThan(0);
    expect(s.levels).not.toBeNull();
  });
  it('é determinístico', () => {
    expect(computeSnapshot(candles(300))).toEqual(computeSnapshot(candles(300)));
  });
});
