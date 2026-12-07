import { z } from 'zod';
import { IntervalSchema, type Interval, type Market } from '@cryptoradar/core';
import { EpochMsSchema, NonNegativeDecimalSchema } from '../decimal.ts';
import { BINANCE_BASE_URLS } from '../endpoints.ts';
import type { Kline } from '../kline.ts';
import { assertSymbol } from '../rest/spot.ts';

export function klineStreamName(symbol: string, interval: Interval): string {
  assertSymbol(symbol);
  return `${symbol.toLowerCase()}@kline_${interval}`;
}

/** Stream de liquidações de todos os símbolos USDⓈ-M. */
export const ALL_LIQUIDATIONS_STREAM = '!forceOrder@arr';

/** URL de stream combinado (`/stream?streams=a/b/c`). */
export function combinedStreamUrl(market: Market, streams: readonly string[]): string {
  if (streams.length === 0) throw new RangeError('nenhum stream informado');
  const base =
    market === 'SPOT' ? BINANCE_BASE_URLS.spotStream : BINANCE_BASE_URLS.usdmMarketStream;
  return `${base}/stream?streams=${streams.join('/')}`;
}

/** Divide os streams em grupos para várias conexões. */
export function chunkStreams(streams: readonly string[], maxPerConnection: number): string[][] {
  if (!Number.isInteger(maxPerConnection) || maxPerConnection < 1) {
    throw new RangeError('maxPerConnection deve ser inteiro positivo');
  }
  const unique = [...new Set(streams)];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += maxPerConnection) {
    chunks.push(unique.slice(i, i + maxPerConnection));
  }
  return chunks;
}

const WsKlineEventSchema = z.looseObject({
  e: z.literal('kline'),
  E: EpochMsSchema,
  s: z.string(),
  k: z.looseObject({
    t: EpochMsSchema,
    T: EpochMsSchema,
    s: z.string(),
    i: IntervalSchema,
    o: NonNegativeDecimalSchema,
    c: NonNegativeDecimalSchema,
    h: NonNegativeDecimalSchema,
    l: NonNegativeDecimalSchema,
    v: NonNegativeDecimalSchema,
    n: z.number().int().nonnegative(),
    x: z.boolean(),
    q: NonNegativeDecimalSchema,
    V: NonNegativeDecimalSchema,
    Q: NonNegativeDecimalSchema,
  }),
});

const WsForceOrderEventSchema = z.looseObject({
  e: z.literal('forceOrder'),
  E: EpochMsSchema,
  o: z.looseObject({
    s: z.string(),
    S: z.enum(['BUY', 'SELL']),
    o: z.string(),
    q: NonNegativeDecimalSchema,
    p: NonNegativeDecimalSchema,
    ap: NonNegativeDecimalSchema,
    X: z.string(),
    l: NonNegativeDecimalSchema,
    z: NonNegativeDecimalSchema,
    T: EpochMsSchema,
  }),
});

const CombinedEnvelopeSchema = z.object({ stream: z.string(), data: z.unknown() });

export interface KlineStreamEvent {
  type: 'kline';
  stream: string;
  eventTime: number;
  symbol: string;
  interval: Interval;
  kline: Kline;
}

/**
 * Liquidação forçada. A Binance envia apenas a MAIOR liquidação por símbolo a
 * cada 1000 ms: é uma amostra, não o total liquidado.
 */
export interface LiquidationStreamEvent {
  type: 'liquidation';
  stream: string;
  eventTime: number;
  symbol: string;
  /** Lado da ordem de liquidação (SELL = posição comprada liquidada). */
  side: 'BUY' | 'SELL';
  status: string;
  price: string;
  averagePrice: string;
  originalQuantity: string;
  filledAccumulatedQuantity: string;
  tradeTime: number;
}

export type StreamEvent =
  | KlineStreamEvent
  | LiquidationStreamEvent
  | { type: 'unknown'; stream: string }
  | { type: 'invalid'; stream: string | undefined; reason: string };

/** Interpreta uma mensagem de stream combinado. Nunca lança exceção. */
export function parseStreamMessage(raw: string): StreamEvent {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { type: 'invalid', stream: undefined, reason: 'mensagem não é JSON' };
  }
  const envelope = CombinedEnvelopeSchema.safeParse(json);
  if (!envelope.success) return { type: 'invalid', stream: undefined, reason: 'envelope inválido' };
  const { stream, data } = envelope.data;

  if (stream.includes('@kline_')) {
    const parsed = WsKlineEventSchema.safeParse(data);
    if (!parsed.success) return { type: 'invalid', stream, reason: 'evento kline inválido' };
    const { E, s, k } = parsed.data;
    return {
      type: 'kline',
      stream,
      eventTime: E,
      symbol: s,
      interval: k.i,
      kline: {
        openTime: k.t,
        closeTime: k.T,
        open: k.o,
        high: k.h,
        low: k.l,
        close: k.c,
        volume: k.v,
        quoteVolume: k.q,
        trades: k.n,
        takerBuyBaseVolume: k.V,
        takerBuyQuoteVolume: k.Q,
        isClosed: k.x,
      },
    };
  }

  if (stream.includes('forceOrder')) {
    const parsed = WsForceOrderEventSchema.safeParse(data);
    if (!parsed.success) return { type: 'invalid', stream, reason: 'evento forceOrder inválido' };
    const { E, o } = parsed.data;
    return {
      type: 'liquidation',
      stream,
      eventTime: E,
      symbol: o.s,
      side: o.S,
      status: o.X,
      price: o.p,
      averagePrice: o.ap,
      originalQuantity: o.q,
      filledAccumulatedQuantity: o.z,
      tradeTime: o.T,
    };
  }

  return { type: 'unknown', stream };
}
