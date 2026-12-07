import { createHash } from 'node:crypto';
import { INDICATOR_PARAMS } from '@cryptoradar/indicators';
import type { Horizon, Interval, Strategy } from '@cryptoradar/core';

/**
 * Configuração do motor v1 (proposta 0002, aprovada em 2026-12-07).
 * QUALQUER mudança aqui exige nova `version`: o histórico registra qual versão
 * produziu cada análise, e `configHash` impede que uma configuração diferente
 * seja gravada com a mesma versão.
 */
export const ENGINE_CONFIG = {
  version: '1.0.0',
  indicators: INDICATOR_PARAMS,
  strategies: {
    DAY_TRADE: { horizon: 'DAILY', principal: '1h', trigger: '15m' },
    SWING_TRADE: { horizon: 'WEEKLY', principal: '1d', trigger: '4h' },
    POSITION_TRADE: { horizon: 'MONTHLY', principal: '1w', trigger: '1d' },
  },
  timeframeWeights: { principal: 0.6, trigger: 0.4 },
  /** Peso de cada categoria dentro de um timeframe; dividido igualmente entre seus fatores. */
  categories: {
    trend: { weight: 0.35, factors: ['trend_stack', 'trend_long', 'trend_cross', 'trend_short'] },
    momentum: { weight: 0.25, factors: ['rsi_zone', 'macd_hist'] },
    volatility: { weight: 0.1, factors: ['bb_position'] },
    volume: { weight: 0.1, factors: ['volume_confirm'] },
    levels: { weight: 0.2, factors: ['level_room'] },
    /** Peso EXTRA, só nos timeframes listados em `derivativesIntervals`. */
    derivatives: { weight: 0.2, factors: ['oi_price', 'funding_extreme'] },
  },
  derivativesIntervals: ['1h', '4h', '1d'],
  thresholds: {
    rsi: { bullishFrom: 55, bearishTo: 45, overbought: 70, oversold: 30 },
    relativeVolume: 1.5,
    levelRoom: { bullish: 1.5, bearish: 0.67 },
    oiChange24h: 0.03,
    funding: { crowdedLong: 0.0005, crowdedShort: -0.0003, samples: 3 },
    compression: { lookback: 120, quantile: 0.2 },
    direction: 30,
    minCoverage: 60,
  },
  /** Candles carregados por timeframe (EMA 200 exige 450). */
  candlesPerTimeframe: 500,
} as const satisfies {
  strategies: Record<Strategy, { horizon: Horizon; principal: Interval; trigger: Interval }>;
  derivativesIntervals: readonly Interval[];
  [key: string]: unknown;
};

export type EngineConfig = typeof ENGINE_CONFIG;
export type FactorId =
  (typeof ENGINE_CONFIG.categories)[keyof typeof ENGINE_CONFIG.categories]['factors'][number];

/** JSON canônico (chaves ordenadas) para hash estável. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

export function configHash(config: unknown = ENGINE_CONFIG): string {
  return createHash('sha256').update(canonicalJson(config)).digest('hex');
}
