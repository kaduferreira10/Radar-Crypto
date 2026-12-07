import type { Direction, Horizon, Interval, Strategy } from '@cryptoradar/core';
import type { FactorId } from './config.ts';

export interface EngineCandle {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TimeframeInput {
  interval: Interval;
  /** Candles FECHADOS em ordem cronológica. */
  candles: readonly EngineCandle[];
  /** openTime do último candle fechado esperado no momento da análise. */
  expectedLastOpenTime: number;
  /** Há lacuna OPEN dentro da janela usada. */
  hasOpenGap: boolean;
}

/** Métricas do perpétuo. Ausente quando Futures não está disponível. */
export interface DerivativesInput {
  /** Open interest (contratos) agora e 24 h antes; null se faltar algum ponto. */
  openInterestNow: number | null;
  openInterest24hAgo: number | null;
  /** Variação do preço em 24 h (fração), calculada dos candles. */
  priceChange24h: number | null;
  /** Taxas de funding mais recentes (mais recente por último). */
  fundingRates: readonly number[];
  /** Somente contexto (não pontua). */
  globalLongShortRatio: number | null;
  topTraderLongShortRatio: number | null;
  liquidations24h: { longNotional: number; shortNotional: number } | null;
}

export interface AnalysisInput {
  strategy: Strategy;
  principal: TimeframeInput;
  trigger: TimeframeInput;
  derivatives: DerivativesInput | null;
}

export type Signal = -1 | -0.5 | 0 | 0.5 | 1;

export interface FactorResult {
  id: FactorId;
  tf: Interval;
  /** null = indisponível (fora da soma; reduz a cobertura). */
  signal: Signal | null;
  weight: number;
  /** Valores usados na decisão (auditoria). */
  values: Record<string, number | null>;
}

export type AnalysisStatus = 'COMPLETE' | 'PARTIAL' | 'INSUFFICIENT_DATA' | 'STALE';

export interface AnalysisResult {
  engineVersion: string;
  strategy: Strategy;
  horizon: Horizon;
  status: AnalysisStatus;
  /** null quando não há direção publicável (STALE ou cobertura insuficiente). */
  direction: Direction | null;
  /** −100..100: alinhamento das evidências. NÃO é probabilidade. */
  score: number;
  /** 0..100: fração (ponderada) das evidências disponíveis. */
  coverage: number;
  factors: FactorResult[];
  flags: string[];
  dataWindow: Record<string, { first: number | null; last: number | null; bars: number }>;
  context: {
    globalLongShortRatio: number | null;
    topTraderLongShortRatio: number | null;
    liquidations24h: { longNotional: number; shortNotional: number } | null;
  };
}
