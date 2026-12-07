import { describe, expect, it } from 'vitest';
import { findMissingRanges } from './gaps.ts';
import { alignDown } from './intervals.ts';

const H = 3_600_000;

describe('findMissingRanges', () => {
  it('sem lacunas', () => {
    expect(findMissingRanges([0, H, 2 * H], H, 0, 2 * H)).toEqual([]);
  });
  it('lacunas no início, no meio e no fim', () => {
    expect(findMissingRanges([2 * H, 3 * H, 6 * H], H, 0, 8 * H)).toEqual([
      { from: 0, to: H, missing: 2 },
      { from: 4 * H, to: 5 * H, missing: 2 },
      { from: 7 * H, to: 8 * H, missing: 2 },
    ]);
  });
  it('ignora pontos fora da janela e série vazia', () => {
    expect(findMissingRanges([-H, 10 * H], H, 0, H)).toEqual([{ from: 0, to: H, missing: 2 }]);
    expect(findMissingRanges([], H, H, 0)).toEqual([]);
  });
});

describe('alignDown', () => {
  it('alinha ao início do candle, com semana na segunda-feira', () => {
    expect(alignDown(Date.UTC(2026, 11, 7, 18, 37), '15m')).toBe(Date.UTC(2026, 11, 7, 18, 30));
    expect(alignDown(Date.UTC(2026, 11, 7, 18, 37), '4h')).toBe(Date.UTC(2026, 11, 7, 16));
    // 2026-12-10 é quinta; a semana começou na segunda 2026-12-07 (observado na Binance).
    expect(alignDown(Date.UTC(2026, 11, 10, 5), '1w')).toBe(Date.UTC(2026, 11, 7));
    expect(alignDown(Date.UTC(2026, 11, 7), '1w')).toBe(Date.UTC(2026, 11, 7));
  });
});
