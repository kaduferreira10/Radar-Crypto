/**
 * Endereços e pesos dos endpoints públicos usados pelo CryptoRadar.
 *
 * Fonte: tipos e JSDoc dos SDKs oficiais da Binance publicados no npm
 * (@binance/spot 35.0.2, @binance/derivatives-trading-usds-futures 39.0.8,
 * @binance/common 2.5.7) e o conector oficial legado @binance/connector 3.6.1.
 * Ver docs/binance.md para o detalhamento e o que ainda falta confirmar.
 */

export const BINANCE_BASE_URLS = {
  /** Endpoint somente de dados de mercado (sem rotas de conta). */
  spotMarketData: 'https://data-api.binance.vision',
  spot: 'https://api.binance.com',
  usdm: 'https://fapi.binance.com',
  /**
   * WebSocket somente de dados de mercado (doc. oficial: binance-spot-api-docs,
   * web-socket-streams.md). Mesmos streams e formato de stream.binance.com.
   */
  spotStream: 'wss://data-stream.binance.vision',
  /** Streams de kline e liquidação usam a rota `market` após a migração. */
  usdmMarketStream: 'wss://fstream.binance.com/market',
} as const;

export const SPOT_PATHS = {
  ping: '/api/v3/ping',
  time: '/api/v3/time',
  exchangeInfo: '/api/v3/exchangeInfo',
  klines: '/api/v3/klines',
  ticker24hr: '/api/v3/ticker/24hr',
} as const;

export const USDM_PATHS = {
  exchangeInfo: '/fapi/v1/exchangeInfo',
  klines: '/fapi/v1/klines',
  premiumIndex: '/fapi/v1/premiumIndex',
  fundingRate: '/fapi/v1/fundingRate',
  openInterest: '/fapi/v1/openInterest',
  openInterestHist: '/futures/data/openInterestHist',
  globalLongShortAccountRatio: '/futures/data/globalLongShortAccountRatio',
  topLongShortPositionRatio: '/futures/data/topLongShortPositionRatio',
} as const;

/** Limites de `limit` por requisição de klines. */
export const KLINE_LIMITS = {
  /** Spot: "Default: 500; Maximum: 1000" (binance-spot-api-docs, rest-api.md). */
  spotMax: 1000,
  /**
   * USDⓈ-M: o SDK oficial não informa o máximo. A tabela de pesos vai além de
   * 1000, mas usamos 499 (peso 2) para ter o melhor custo por candle sem
   * depender de um valor não confirmado.
   */
  usdmDefault: 499,
} as const;

export const SPOT_WEIGHTS = {
  exchangeInfo: 20,
  klines: 2,
  ping: 1,
  time: 1,
} as const;

/** Peso de GET /api/v3/ticker/24hr conforme o número de símbolos pedidos. */
export function spotTicker24hrWeight(symbolCount: number | undefined): number {
  if (symbolCount === undefined) return 80;
  if (symbolCount <= 20) return 2;
  if (symbolCount <= 100) return 40;
  return 80;
}

/** Peso de GET /fapi/v1/klines conforme `limit`. */
export function usdmKlinesWeight(limit: number): number {
  if (limit < 100) return 1;
  if (limit < 500) return 2;
  if (limit <= 1000) return 5;
  return 10;
}

export const USDM_WEIGHTS = {
  exchangeInfo: 1,
  premiumIndexSymbol: 1,
  openInterest: 1,
} as const;

/**
 * Endpoints de /futures/data/* têm limite próprio por IP (1000 req / 5 min) e
 * só retêm os últimos 30 dias. A taxa de funding (limit ≤ 200) divide
 * 500 req / 5 min com /fapi/v1/fundingInfo.
 */
export const USDM_SEPARATE_LIMITS = {
  futuresData: { requests: 1000, windowMs: 5 * 60_000 },
  fundingRate: { requests: 500, windowMs: 5 * 60_000 },
} as const;

/** Retenção informada pela Binance para os endpoints de estatísticas. */
export const USDM_STATS_RETENTION_MS = 30 * 24 * 60 * 60_000;
