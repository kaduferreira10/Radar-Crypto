import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  SYNTHETIC_T0,
  syntheticDailyKline,
  syntheticSpotSymbol,
  syntheticUsdmSymbol,
} from '../testing/fixtures.ts';
import type { Kline } from '../kline.ts';
import {
  DEFAULT_UNIVERSE_CRITERIA,
  medianDecimal,
  selectUniverse,
  type UniverseInput,
} from './select.ts';
import { startOfUtcDay } from './collect.ts';

// Universo SINTÉTICO: ativos fictícios (AAA, BBB...), volumes inventados.
const ASOF = SYNTHETIC_T0;
const window30 = (volume: (day: number) => string): Kline[] =>
  Array.from({ length: 30 }, (_, i) => syntheticDailyKline(ASOF - (30 - i) * DAY_MS, volume(i)));

function baseInput(): UniverseInput {
  const names = ['AAA', 'BBB', 'CCC'];
  return {
    asOf: ASOF,
    spotSymbols: names.map((n) => syntheticSpotSymbol(`${n}USDT`, n)),
    usdmSymbols: names.map((n) => syntheticUsdmSymbol(`${n}USDT`, n)),
    dailyKlines: {
      AAAUSDT: window30(() => '100'),
      BBBUSDT: window30((i) => String(1000 + i)),
      CCCUSDT: window30(() => '500.5'),
    },
    firstDailyOpenTime: Object.fromEntries(names.map((n) => [`${n}USDT`, ASOF - 2000 * DAY_MS])),
  };
}

describe('medianDecimal', () => {
  it('é exata para quantidade par e ímpar', () => {
    expect(medianDecimal(['3', '1', '2'])).toBe('2');
    expect(medianDecimal(['1', '2'])).toBe('1.5');
    expect(medianDecimal(['0.1', '0.2'])).toBe('0.15');
    expect(medianDecimal(['10.25', '10.25'])).toBe('10.25');
    expect(() => medianDecimal([])).toThrow();
  });
});

describe('selectUniverse', () => {
  it('ordena pelo volume mediano e corta no tamanho alvo', () => {
    const result = selectUniverse(baseInput(), { ...DEFAULT_UNIVERSE_CRITERIA, targetSize: 2 });
    expect(result.members.map((m) => [m.rank, m.spotSymbol, m.medianQuoteVolume])).toEqual([
      [1, 'BBBUSDT', '1014.5'],
      [2, 'CCCUSDT', '500.5'],
    ]);
    expect(result.excluded).toEqual([{ spotSymbol: 'AAAUSDT', reason: 'BELOW_CUTOFF' }]);
    expect(result.eligibleCount).toBe(3);
  });

  it('registra o motivo de cada exclusão', () => {
    const input = baseInput();
    const extra = (n: string) => syntheticSpotSymbol(`${n}USDT`, n);
    input.spotSymbols = [
      ...input.spotSymbols,
      extra('USDC'),
      extra('NOPERP'),
      syntheticSpotSymbol('HALTUSDT', 'HALT', { status: 'BREAK' }),
      extra('NEWP'),
      extra('YOUNG'),
      extra('GAPS'),
      extra('NOKL'),
      syntheticSpotSymbol('AAABTC', 'AAA', { quoteAsset: 'BTC' }),
    ];
    input.usdmSymbols = [
      ...input.usdmSymbols,
      syntheticUsdmSymbol('NEWPUSDT', 'NEWP', { onboardDate: ASOF - 10 * DAY_MS }),
      syntheticUsdmSymbol('YOUNGUSDT', 'YOUNG'),
      syntheticUsdmSymbol('GAPSUSDT', 'GAPS'),
      syntheticUsdmSymbol('NOKLUSDT', 'NOKL'),
    ];
    input.dailyKlines = {
      ...input.dailyKlines,
      YOUNGUSDT: window30(() => '1'),
      GAPSUSDT: window30(() => '1').slice(1),
    };
    input.firstDailyOpenTime = {
      ...input.firstDailyOpenTime,
      YOUNGUSDT: ASOF - 100 * DAY_MS,
      GAPSUSDT: ASOF - 2000 * DAY_MS,
    };
    const result = selectUniverse(input);
    expect(Object.fromEntries(result.excluded.map((e) => [e.spotSymbol, e.reason]))).toEqual({
      USDCUSDT: 'EXCLUDED_BASE_ASSET',
      NOPERPUSDT: 'NO_PERPETUAL',
      HALTUSDT: 'SPOT_NOT_TRADING',
      NEWPUSDT: 'PERPETUAL_TOO_NEW',
      YOUNGUSDT: 'INSUFFICIENT_HISTORY',
      GAPSUSDT: 'INCOMPLETE_VOLUME_WINDOW',
      NOKLUSDT: 'MISSING_DAILY_KLINES',
    });
    expect(result.members).toHaveLength(3);
  });

  it('só associa perpétuo com símbolo diferente via alias explícito', () => {
    const input = baseInput();
    input.usdmSymbols = input.usdmSymbols.map((s) =>
      s.symbol === 'AAAUSDT' ? { ...s, symbol: '1000AAAUSDT', baseAsset: '1000AAA' } : s,
    );
    expect(selectUniverse(input).excluded).toContainEqual({
      spotSymbol: 'AAAUSDT',
      reason: 'NO_PERPETUAL',
    });
    const withAlias = selectUniverse(input, {
      ...DEFAULT_UNIVERSE_CRITERIA,
      perpetualAliases: { AAAUSDT: '1000AAAUSDT' },
    });
    expect(withAlias.members.find((m) => m.spotSymbol === 'AAAUSDT')?.usdmSymbol).toBe(
      '1000AAAUSDT',
    );
  });

  it('aplica volume mínimo e ignora candles abertos ou fora da janela', () => {
    const input = baseInput();
    const aaa = input.dailyKlines['AAAUSDT']!;
    input.dailyKlines = {
      ...input.dailyKlines,
      AAAUSDT: [...aaa.slice(0, 29), { ...aaa[29]!, isClosed: false }],
    };
    const result = selectUniverse(input, {
      ...DEFAULT_UNIVERSE_CRITERIA,
      minMedianQuoteVolume: '600',
    });
    expect(result.excluded).toEqual(
      expect.arrayContaining([
        { spotSymbol: 'AAAUSDT', reason: 'INCOMPLETE_VOLUME_WINDOW' },
        { spotSymbol: 'CCCUSDT', reason: 'LOW_VOLUME' },
      ]),
    );
    expect(result.members.map((m) => m.spotSymbol)).toEqual(['BBBUSDT']);
  });

  it('é determinística e desempata por símbolo', () => {
    const input = baseInput();
    input.dailyKlines = {
      ...input.dailyKlines,
      BBBUSDT: window30(() => '100'),
      CCCUSDT: window30(() => '100'),
    };
    const a = selectUniverse(input);
    const b = selectUniverse({ ...input, spotSymbols: [...input.spotSymbols].reverse() });
    expect(a).toEqual(b);
    expect(a.members.map((m) => m.spotSymbol)).toEqual(['AAAUSDT', 'BBBUSDT', 'CCCUSDT']);
  });

  it('startOfUtcDay', () => {
    expect(startOfUtcDay(ASOF + 5 * 3_600_000)).toBe(ASOF);
  });
});
