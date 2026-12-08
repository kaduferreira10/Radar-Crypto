import { z } from 'zod';
import { INTERVAL_MS, type Interval } from '@cryptoradar/core';
import { compareNonNegativeDecimals, EpochMsSchema, NonNegativeDecimalSchema } from './decimal.ts';
import { BinanceResponseValidationError } from './errors.ts';

/** Candle normalizado (mesmo formato para REST e WebSocket, Spot e USDⓈ-M). */
export interface Kline {
  openTime: number;
  closeTime: number;
  open: string;
  high: string;
  low: string;
  close: string;
  /** Volume no ativo base. */
  volume: string;
  /** Volume no ativo de cotação (ex.: USDT). */
  quoteVolume: string;
  trades: number;
  takerBuyBaseVolume: string;
  takerBuyQuoteVolume: string;
  /** true somente quando o candle já fechou; candles abertos nunca são gravados. */
  isClosed: boolean;
}

/**
 * Linha de GET /api/v3/klines e /fapi/v1/klines.
 *
 * Layout confirmado na documentação oficial (binance-spot-api-docs, rest-api.md)
 * e com dados reais em 2026-12-07: [openTime, open, high, low, close, volume,
 * closeTime, quoteVolume, trades, takerBuyBase, takerBuyQuote, ignore].
 * `checkKlineInvariants` continua rejeitando qualquer linha incoerente.
 */
export const RestKlineRowSchema = z.tuple(
  [
    EpochMsSchema, // 0 open time
    NonNegativeDecimalSchema, // 1 open
    NonNegativeDecimalSchema, // 2 high
    NonNegativeDecimalSchema, // 3 low
    NonNegativeDecimalSchema, // 4 close
    NonNegativeDecimalSchema, // 5 volume (base)
    EpochMsSchema, // 6 close time
    NonNegativeDecimalSchema, // 7 quote volume
    z.number().int().nonnegative(), // 8 number of trades
    NonNegativeDecimalSchema, // 9 taker buy base volume
    NonNegativeDecimalSchema, // 10 taker buy quote volume
  ],
  z.unknown(), // 11 campo ignorado e eventuais campos futuros
);
export type RestKlineRow = z.infer<typeof RestKlineRowSchema>;
export const RestKlinesResponseSchema = z.array(RestKlineRowSchema);

export function klineFromRestRow(row: RestKlineRow, now: number): Kline {
  const [
    openTime,
    open,
    high,
    low,
    close,
    volume,
    closeTime,
    quoteVolume,
    trades,
    tbBase,
    tbQuote,
  ] = row;
  return {
    openTime,
    closeTime,
    open,
    high,
    low,
    close,
    volume,
    quoteVolume,
    trades,
    takerBuyBaseVolume: tbBase,
    takerBuyQuoteVolume: tbQuote,
    isClosed: closeTime < now,
  };
}

const ALIGNED_INTERVALS: ReadonlySet<Interval> = new Set(['15m', '1h', '4h', '1d']);

/**
 * Vela cortada por parada de negociação (proposta 0009, E1): termina antes do
 * fim normal do intervalo, mas depois da abertura. Visto com dados reais:
 * SNDKBUSDT 1h de 20/11/2026 00:00 terminou às 00:29:59.999 (desdobramento).
 */
export function isHaltTruncated(k: Kline, interval: Interval): boolean {
  return k.closeTime > k.openTime && k.closeTime < k.openTime + INTERVAL_MS[interval] - 1;
}

/**
 * Regras de integridade de um candle. Devolve a lista de violações (vazia se
 * estiver tudo certo). Comparações de preço são exatas (sem float).
 */
export function checkKlineInvariants(k: Kline, interval: Interval): string[] {
  const issues: string[] = [];
  const duration = INTERVAL_MS[interval];
  if (k.closeTime !== k.openTime + duration - 1 && !isHaltTruncated(k, interval)) {
    issues.push(`closeTime incoerente com o intervalo ${interval}`);
  }
  // Intervalos até 1d são alinhados ao UTC (timeZone padrão 0). A âncora do
  // 1w não é verificada aqui por não estar confirmada em fonte oficial.
  if (ALIGNED_INTERVALS.has(interval) && k.openTime % duration !== 0) {
    issues.push(`openTime não alinhado ao intervalo ${interval}`);
  }
  if (compareNonNegativeDecimals(k.high, k.low) < 0) issues.push('high < low');
  for (const [name, value] of [
    ['open', k.open],
    ['close', k.close],
  ] as const) {
    if (compareNonNegativeDecimals(value, k.high) > 0) issues.push(`${name} > high`);
    if (compareNonNegativeDecimals(value, k.low) < 0) issues.push(`${name} < low`);
  }
  if (compareNonNegativeDecimals(k.takerBuyBaseVolume, k.volume) > 0) {
    issues.push('takerBuyBaseVolume > volume');
  }
  if (compareNonNegativeDecimals(k.takerBuyQuoteVolume, k.quoteVolume) > 0) {
    issues.push('takerBuyQuoteVolume > quoteVolume');
  }
  if (k.trades === 0 && compareNonNegativeDecimals(k.volume, '0') !== 0) {
    issues.push('volume sem negociações');
  }
  return issues;
}

/**
 * Valida a resposta inteira de klines: formato, invariantes de cada candle,
 * ordem crescente e ausência de duplicatas. Qualquer violação rejeita o lote
 * inteiro (nada é gravado parcialmente).
 */
export function parseRestKlines(
  json: unknown,
  interval: Interval,
  now: number,
  context: string,
): Kline[] {
  const parsed = RestKlinesResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new BinanceResponseValidationError(
      context,
      parsed.error.issues.map((i) => `${i.path.join('.') || '(raiz)'}: ${i.message}`),
    );
  }
  const klines = parsed.data.map((row) => {
    const k = klineFromRestRow(row, now);
    // Cortada por parada: só é dada como fechada depois do fim normal do
    // intervalo, para nunca gravar uma vela que ainda pode mudar.
    return isHaltTruncated(k, interval)
      ? { ...k, isClosed: now >= k.openTime + INTERVAL_MS[interval] }
      : k;
  });
  const issues: string[] = [];
  klines.forEach((k, index) => {
    for (const issue of checkKlineInvariants(k, interval)) issues.push(`[${index}] ${issue}`);
    const previous = klines[index - 1];
    if (previous && k.openTime <= previous.openTime) {
      issues.push(`[${index}] fora de ordem ou duplicado`);
    }
  });
  if (issues.length > 0) throw new BinanceResponseValidationError(context, issues);
  return klines;
}
