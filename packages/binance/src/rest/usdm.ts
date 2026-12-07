import { z } from 'zod';
import { DecimalStringSchema, EpochMsSchema, NonNegativeDecimalSchema } from '../decimal.ts';
import {
  KLINE_LIMITS,
  USDM_PATHS,
  USDM_SEPARATE_LIMITS,
  USDM_WEIGHTS,
  usdmKlinesWeight,
} from '../endpoints.ts';
import { parseRestKlines, type Kline } from '../kline.ts';
import {
  createWindowLimiter,
  systemClock,
  type Clock,
  type WindowLimiter,
} from './rate-limiter.ts';
import type { HttpClient } from './http.ts';
import { assertSymbol, RateLimitSchema, type KlinesRequest } from './spot.ts';

const FilterSchema = z.looseObject({ filterType: z.string() });

export const UsdmSymbolSchema = z.looseObject({
  symbol: z.string().min(1),
  pair: z.string(),
  contractType: z.string(),
  onboardDate: EpochMsSchema,
  status: z.string(),
  baseAsset: z.string().min(1),
  quoteAsset: z.string().min(1),
  marginAsset: z.string().optional(),
  underlyingType: z.string().optional(),
  filters: z.array(FilterSchema),
});
export type UsdmSymbol = z.infer<typeof UsdmSymbolSchema>;

export const UsdmExchangeInfoSchema = z.looseObject({
  serverTime: EpochMsSchema,
  rateLimits: z.array(RateLimitSchema),
  symbols: z.array(UsdmSymbolSchema),
});
export type UsdmExchangeInfo = z.infer<typeof UsdmExchangeInfoSchema>;

export const PremiumIndexSchema = z.looseObject({
  symbol: z.string(),
  markPrice: NonNegativeDecimalSchema,
  indexPrice: NonNegativeDecimalSchema,
  lastFundingRate: DecimalStringSchema,
  nextFundingTime: EpochMsSchema,
  time: EpochMsSchema,
});
export type PremiumIndex = z.infer<typeof PremiumIndexSchema>;

export const FundingRateSchema = z.looseObject({
  symbol: z.string(),
  fundingRate: DecimalStringSchema,
  fundingTime: EpochMsSchema,
  // A Binance pode devolver markPrice vazio em registros antigos.
  markPrice: z.union([NonNegativeDecimalSchema, z.literal('')]).optional(),
  rateType: z.string().optional(),
});
export type FundingRate = z.infer<typeof FundingRateSchema>;

export const OpenInterestSchema = z.looseObject({
  symbol: z.string(),
  openInterest: NonNegativeDecimalSchema,
  time: EpochMsSchema,
});
export type OpenInterest = z.infer<typeof OpenInterestSchema>;

export const OpenInterestHistSchema = z.looseObject({
  symbol: z.string(),
  sumOpenInterest: NonNegativeDecimalSchema,
  sumOpenInterestValue: NonNegativeDecimalSchema,
  /** Fim do período agregado. */
  timestamp: EpochMsSchema,
});
export type OpenInterestHist = z.infer<typeof OpenInterestHistSchema>;

export const LongShortRatioSchema = z.looseObject({
  symbol: z.string(),
  longShortRatio: NonNegativeDecimalSchema,
  longAccount: NonNegativeDecimalSchema,
  shortAccount: NonNegativeDecimalSchema,
  timestamp: EpochMsSchema,
});
export type LongShortRatio = z.infer<typeof LongShortRatioSchema>;

/** Períodos aceitos pelos endpoints /futures/data/* (SDK oficial). */
export const StatsPeriodSchema = z.enum(['5m', '15m', '30m', '1h', '2h', '4h', '6h', '12h', '1d']);
export type StatsPeriod = z.infer<typeof StatsPeriodSchema>;

export interface StatsRequest {
  symbol: string;
  period: StatsPeriod;
  startTime?: number;
  endTime?: number;
  /**
   * Padrão local 30. O SDK oficial não informa o máximo; limitamos a 500 e um
   * HTTP 400 da Binance é tratado como erro não repetível.
   */
  limit?: number;
}

export interface UsdmMarketClient {
  exchangeInfo(): Promise<UsdmExchangeInfo>;
  klines(request: KlinesRequest): Promise<Kline[]>;
  premiumIndex(symbol: string): Promise<PremiumIndex>;
  fundingRateHistory(request: {
    symbol: string;
    startTime?: number;
    endTime?: number;
    limit?: number;
  }): Promise<FundingRate[]>;
  openInterest(symbol: string): Promise<OpenInterest>;
  openInterestHist(request: StatsRequest): Promise<OpenInterestHist[]>;
  globalLongShortAccountRatio(request: StatsRequest): Promise<LongShortRatio[]>;
  topLongShortPositionRatio(request: StatsRequest): Promise<LongShortRatio[]>;
}

export interface UsdmClientOptions {
  clock?: Clock;
  /** Limitadores dos limites separados; criados com folga de 50% se omitidos. */
  futuresDataLimiter?: WindowLimiter;
  fundingRateLimiter?: WindowLimiter;
}

const STATS_MAX_LIMIT = 500;
const FUNDING_MAX_SHARED_LIMIT = 200;

export function createUsdmMarketClient(
  http: HttpClient,
  options: UsdmClientOptions = {},
): UsdmMarketClient {
  const clock = options.clock ?? systemClock;
  const futuresData =
    options.futuresDataLimiter ??
    createWindowLimiter({
      limit: USDM_SEPARATE_LIMITS.futuresData.requests,
      windowMs: USDM_SEPARATE_LIMITS.futuresData.windowMs,
      clock,
    });
  const funding =
    options.fundingRateLimiter ??
    createWindowLimiter({
      limit: USDM_SEPARATE_LIMITS.fundingRate.requests,
      windowMs: USDM_SEPARATE_LIMITS.fundingRate.windowMs,
      clock,
    });

  const stats = async <T>(path: string, schema: z.ZodType<T>, req: StatsRequest) => {
    assertSymbol(req.symbol);
    const limit = req.limit ?? 30;
    if (!Number.isInteger(limit) || limit < 1 || limit > STATS_MAX_LIMIT) {
      throw new RangeError(`limit deve estar entre 1 e ${STATS_MAX_LIMIT}`);
    }
    return http.get({
      path,
      query: {
        symbol: req.symbol,
        period: StatsPeriodSchema.parse(req.period),
        startTime: req.startTime,
        endTime: req.endTime,
        limit,
      },
      // Peso 0 no limite geral; controlado pelo limite próprio de /futures/data.
      weight: 0,
      extraLimiters: [{ limiter: futuresData, cost: 1 }],
      schema: z.array(schema),
    });
  };

  return {
    exchangeInfo() {
      return http.get({
        path: USDM_PATHS.exchangeInfo,
        weight: USDM_WEIGHTS.exchangeInfo,
        schema: UsdmExchangeInfoSchema,
      });
    },

    async klines({ symbol, interval, startTime, endTime, limit = KLINE_LIMITS.usdmDefault }) {
      assertSymbol(symbol);
      if (!Number.isInteger(limit) || limit < 1 || limit > 1000) {
        throw new RangeError('limit deve estar entre 1 e 1000');
      }
      const raw = await http.get({
        path: USDM_PATHS.klines,
        query: { symbol, interval, startTime, endTime, limit },
        weight: usdmKlinesWeight(limit),
        schema: z.unknown(),
      });
      return parseRestKlines(raw, interval, clock.now(), `USDM ${symbol} ${interval}`);
    },

    async premiumIndex(symbol) {
      assertSymbol(symbol);
      return http.get({
        path: USDM_PATHS.premiumIndex,
        query: { symbol },
        weight: USDM_WEIGHTS.premiumIndexSymbol,
        schema: PremiumIndexSchema,
      });
    },

    async fundingRateHistory({ symbol, startTime, endTime, limit = FUNDING_MAX_SHARED_LIMIT }) {
      assertSymbol(symbol);
      if (!Number.isInteger(limit) || limit < 1 || limit > FUNDING_MAX_SHARED_LIMIT) {
        // Acima de 200 o limite cai para 100 req / 5 min; não usamos essa faixa.
        throw new RangeError(`limit deve estar entre 1 e ${FUNDING_MAX_SHARED_LIMIT}`);
      }
      return http.get({
        path: USDM_PATHS.fundingRate,
        query: { symbol, startTime, endTime, limit },
        weight: 0,
        extraLimiters: [{ limiter: funding, cost: 1 }],
        schema: z.array(FundingRateSchema),
      });
    },

    async openInterest(symbol) {
      assertSymbol(symbol);
      return http.get({
        path: USDM_PATHS.openInterest,
        query: { symbol },
        weight: USDM_WEIGHTS.openInterest,
        schema: OpenInterestSchema,
      });
    },

    openInterestHist: (req) => stats(USDM_PATHS.openInterestHist, OpenInterestHistSchema, req),
    globalLongShortAccountRatio: (req) =>
      stats(USDM_PATHS.globalLongShortAccountRatio, LongShortRatioSchema, req),
    topLongShortPositionRatio: (req) =>
      stats(USDM_PATHS.topLongShortPositionRatio, LongShortRatioSchema, req),
  };
}
