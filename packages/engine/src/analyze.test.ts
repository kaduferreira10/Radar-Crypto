import { describe, expect, it } from 'vitest';
import { INTERVAL_MS, type Interval } from '@cryptoradar/core';
import { analyze } from './analyze.ts';
import { configHash, ENGINE_CONFIG } from './config.ts';
import { evaluateTimeframe } from './factors.ts';
import type { DerivativesInput, EngineCandle, TimeframeInput } from './types.ts';

// CENÁRIOS SINTÉTICOS (séries inventadas para exercitar as regras; não são dados de mercado).

const T0 = Date.UTC(2026, 0, 5);

function series(
  interval: Interval,
  n: number,
  price: (i: number) => number,
  volume = () => 100,
): EngineCandle[] {
  return Array.from({ length: n }, (_, i) => {
    const close = price(i);
    const open = i === 0 ? close : price(i - 1);
    return {
      openTime: T0 + i * INTERVAL_MS[interval],
      open,
      high: Math.max(open, close) * 1.002,
      low: Math.min(open, close) * 0.998,
      close,
      volume: volume(),
    };
  });
}

const tf = (
  interval: Interval,
  candles: EngineCandle[],
  overrides: Partial<TimeframeInput> = {},
): TimeframeInput => ({
  interval,
  candles,
  expectedLastOpenTime: candles.at(-1)?.openTime ?? 0,
  hasOpenGap: false,
  ...overrides,
});

// Tendência com oscilação (para existirem pivôs/níveis).
const up = (i: number) => 100 * 1.003 ** i * (1 + 0.01 * Math.sin(i / 3));
const down = (i: number) => 100 * 0.997 ** i * (1 + 0.01 * Math.sin(i / 3));

const neutralDerivatives: DerivativesInput = {
  openInterestNow: 1000,
  openInterest24hAgo: 1000,
  priceChange24h: 0.01,
  fundingRates: [0.0001, 0.0001, 0.0001],
  globalLongShortRatio: 1.2,
  topTraderLongShortRatio: 1.1,
  liquidations24h: { longNotional: 10, shortNotional: 20 },
};

const swing = (
  price: (i: number) => number,
  derivatives: DerivativesInput | null = neutralDerivatives,
) =>
  analyze({
    strategy: 'SWING_TRADE',
    principal: tf('1d', series('1d', 500, price)),
    trigger: tf('4h', series('4h', 500, price)),
    derivatives,
  });

describe('motor de confluência v1', () => {
  it('tendência de alta consistente ⇒ BULLISH com cobertura completa', () => {
    const r = swing(up);
    expect(r.status).toBe('COMPLETE');
    expect(r.direction).toBe('BULLISH');
    expect(r.score).toBeGreaterThanOrEqual(30);
    // No topo de uma alta contínua não há resistência acima: `level_room`
    // fica indisponível (regra aprovada) e a cobertura cai para (1,2−0,2)/1,2.
    expect(r.factors.filter((f) => f.id === 'level_room').every((f) => f.signal === null)).toBe(
      true,
    );
    expect(r.coverage).toBe(83);
    expect(r.horizon).toBe('WEEKLY');
    expect(r.engineVersion).toBe(ENGINE_CONFIG.version);
  });

  it('tendência de baixa consistente ⇒ BEARISH (simétrico)', () => {
    const r = swing(down);
    expect(r.direction).toBe('BEARISH');
    expect(r.score).toBeLessThanOrEqual(-30);
  });

  it('mercado lateral ⇒ NEUTRAL, com suporte e resistência disponíveis', () => {
    const r = swing((i) => 100 * (1 + 0.02 * Math.sin(i / 2)));
    expect(r.coverage).toBe(100);
    expect(r.direction).toBe('NEUTRAL');
    expect(Math.abs(r.score)).toBeLessThan(30);
  });

  it('sem Futures: fatores de derivativos indisponíveis reduzem a cobertura, sem inventar valor', () => {
    const r = swing(up, null);
    expect(r.coverage).toBe(67); // (1,2 − 0,2 níveis − 0,2 derivativos) / 1,2
    expect(r.factors.filter((f) => f.id === 'oi_price').every((f) => f.signal === null)).toBe(true);
    expect(r.flags).toContain('sem_derivativos');
    expect(r.direction).toBe('BULLISH');
  });

  it('histórico curto ⇒ INSUFFICIENT_DATA e sem direção', () => {
    const r = analyze({
      strategy: 'POSITION_TRADE',
      principal: tf('1w', series('1w', 52, up)),
      trigger: tf('1d', series('1d', 40, up)),
      derivatives: null,
    });
    expect(r.status).toBe('INSUFFICIENT_DATA');
    expect(r.direction).toBeNull();
    expect(r.coverage).toBeLessThan(60);
  });

  it('último candle diferente do esperado ⇒ STALE e sem direção', () => {
    const candles = series('1d', 500, up);
    const r = analyze({
      strategy: 'SWING_TRADE',
      principal: tf('1d', candles, {
        expectedLastOpenTime: candles.at(-1)!.openTime + INTERVAL_MS['1d'],
      }),
      trigger: tf('4h', series('4h', 500, up)),
      derivatives: neutralDerivatives,
    });
    expect(r.status).toBe('STALE');
    expect(r.direction).toBeNull();
    expect(r.flags).toContain('dados_desatualizados:1d');
  });

  it('lacuna aberta na janela ⇒ PARTIAL, mantém a direção e sinaliza', () => {
    const r = analyze({
      strategy: 'SWING_TRADE',
      principal: tf('1d', series('1d', 500, up), { hasOpenGap: true }),
      trigger: tf('4h', series('4h', 500, up)),
      derivatives: neutralDerivatives,
    });
    expect(r.status).toBe('PARTIAL');
    expect(r.direction).toBe('BULLISH');
    expect(r.flags).toContain('lacuna_nos_dados:1d');
  });

  it('é determinístico e registra os valores usados', () => {
    expect(swing(up)).toEqual(swing(up));
    const stack = swing(up).factors.find((f) => f.id === 'trend_stack' && f.tf === '1d')!;
    expect(Object.keys(stack.values)).toEqual(['close', 'ema21', 'ema50']);
  });

  it('recusa timeframes que não são os da estratégia', () => {
    expect(() =>
      analyze({
        strategy: 'DAY_TRADE',
        principal: tf('4h', []),
        trigger: tf('15m', []),
        derivatives: null,
      }),
    ).toThrow(RangeError);
  });
});

describe('fatores de derivativos', () => {
  const candles = series('1h', 300, up);
  const factor = (d: DerivativesInput, id: string) =>
    evaluateTimeframe('1h', candles, d).factors.find((f) => f.id === id)!;

  it('OI subindo ≥ 3% confirma a direção do preço', () => {
    expect(
      factor({ ...neutralDerivatives, openInterestNow: 1040, priceChange24h: 0.02 }, 'oi_price')
        .signal,
    ).toBe(1);
    expect(
      factor({ ...neutralDerivatives, openInterestNow: 1040, priceChange24h: -0.02 }, 'oi_price')
        .signal,
    ).toBe(-1);
    expect(
      factor({ ...neutralDerivatives, openInterestNow: 950, priceChange24h: 0.02 }, 'oi_price')
        .signal,
    ).toBe(0);
  });

  it('funding extremo é a única leitura contrária, com meio peso de sinal', () => {
    expect(
      factor({ ...neutralDerivatives, fundingRates: [0.001, 0.001, 0.001] }, 'funding_extreme')
        .signal,
    ).toBe(-0.5);
    expect(
      factor(
        { ...neutralDerivatives, fundingRates: [-0.0005, -0.0005, -0.0005] },
        'funding_extreme',
      ).signal,
    ).toBe(0.5);
    expect(
      factor({ ...neutralDerivatives, fundingRates: [0.001] }, 'funding_extreme').signal,
    ).toBeNull();
  });

  it('15m e 1w não têm fatores de derivativos', () => {
    expect(
      evaluateTimeframe('15m', candles, neutralDerivatives).factors.some(
        (f) => f.id === 'oi_price',
      ),
    ).toBe(false);
  });
});

describe('configuração versionada', () => {
  it('hash estável e sensível a qualquer mudança', () => {
    expect(configHash()).toBe(configHash(JSON.parse(JSON.stringify(ENGINE_CONFIG))));
    const changed = JSON.parse(JSON.stringify(ENGINE_CONFIG));
    changed.thresholds.direction = 31;
    expect(configHash(changed)).not.toBe(configHash());
  });
  it('pesos das categorias técnicas somam 1 por timeframe', () => {
    const c = ENGINE_CONFIG.categories;
    expect(
      c.trend.weight + c.momentum.weight + c.volatility.weight + c.volume.weight + c.levels.weight,
    ).toBeCloseTo(1, 12);
  });
});
