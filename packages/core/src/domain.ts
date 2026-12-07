import { z } from 'zod';

/** Mercados suportados. SPOT = Binance Spot; USDM = Binance USDⓈ-M Futures. */
export const MarketSchema = z.enum(['SPOT', 'USDM']);
export type Market = z.infer<typeof MarketSchema>;

/** Intervalos de candle usados pelas estratégias (nomenclatura da Binance). */
export const IntervalSchema = z.enum(['15m', '1h', '4h', '1d', '1w']);
export type Interval = z.infer<typeof IntervalSchema>;

export const StrategySchema = z.enum(['DAY_TRADE', 'SWING_TRADE', 'POSITION_TRADE']);
export type Strategy = z.infer<typeof StrategySchema>;

export const HorizonSchema = z.enum(['DAILY', 'WEEKLY', 'MONTHLY']);
export type Horizon = z.infer<typeof HorizonSchema>;

export const DirectionSchema = z.enum(['BULLISH', 'BEARISH', 'NEUTRAL']);
export type Direction = z.infer<typeof DirectionSchema>;

/** Timeframes analisados por estratégia (definição de produto, Fase 0). */
export const STRATEGY_INTERVALS = {
  DAY_TRADE: ['15m', '1h'],
  SWING_TRADE: ['4h', '1d'],
  POSITION_TRADE: ['1d', '1w'],
} as const satisfies Record<Strategy, readonly Interval[]>;

const MINUTE_MS = 60_000;

/** Duração fixa de cada intervalo, em milissegundos. */
export const INTERVAL_MS = {
  '15m': 15 * MINUTE_MS,
  '1h': 60 * MINUTE_MS,
  '4h': 4 * 60 * MINUTE_MS,
  '1d': 24 * 60 * MINUTE_MS,
  '1w': 7 * 24 * 60 * MINUTE_MS,
} as const satisfies Record<Interval, number>;

/** Todos os intervalos que precisam ser coletados (união dos de todas as estratégias). */
export const REQUIRED_INTERVALS: readonly Interval[] = IntervalSchema.options.filter((interval) =>
  Object.values(STRATEGY_INTERVALS).some((list) =>
    (list as readonly Interval[]).includes(interval),
  ),
);
