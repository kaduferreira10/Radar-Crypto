import { describe, expect, it } from 'vitest';
import {
  DirectionSchema,
  INTERVAL_MS,
  IntervalSchema,
  REQUIRED_INTERVALS,
  STRATEGY_INTERVALS,
  StrategySchema,
} from './domain.ts';
import { INFORMATIONAL_DISCLAIMER } from './disclaimer.ts';

describe('domínio', () => {
  it('toda estratégia usa apenas intervalos suportados', () => {
    for (const strategy of StrategySchema.options) {
      for (const interval of STRATEGY_INTERVALS[strategy]) {
        expect(IntervalSchema.safeParse(interval).success).toBe(true);
      }
    }
  });

  it('coleta exatamente os intervalos exigidos pelas estratégias', () => {
    expect(REQUIRED_INTERVALS).toEqual(['15m', '1h', '4h', '1d', '1w']);
  });

  it('durações de intervalos são crescentes e consistentes', () => {
    expect(INTERVAL_MS['1h']).toBe(4 * INTERVAL_MS['15m']);
    expect(INTERVAL_MS['4h']).toBe(4 * INTERVAL_MS['1h']);
    expect(INTERVAL_MS['1d']).toBe(6 * INTERVAL_MS['4h']);
    expect(INTERVAL_MS['1w']).toBe(7 * INTERVAL_MS['1d']);
  });

  it('direções são exatamente bullish, bearish e neutral', () => {
    expect(DirectionSchema.options).toEqual(['BULLISH', 'BEARISH', 'NEUTRAL']);
  });

  it('aviso informativo deixa claro que score não é probabilidade de lucro', () => {
    expect(INFORMATIONAL_DISCLAIMER).toMatch(/não representa probabilidade de lucro/);
    expect(INFORMATIONAL_DISCLAIMER).toMatch(/Não é recomendação, consultoria/);
    expect(INFORMATIONAL_DISCLAIMER).toMatch(/não preveem preços/);
  });
});
