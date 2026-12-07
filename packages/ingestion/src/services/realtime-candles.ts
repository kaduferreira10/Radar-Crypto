import type { KlineStreamEvent } from '@cryptoradar/binance';
import type { Market } from '@cryptoradar/core';
import type { PrismaClient } from '@cryptoradar/db';
import { insertClosedCandles } from '../repositories/candles.ts';

/**
 * Grava candles FECHADOS recebidos pelo WebSocket (source WEBSOCKET).
 * Candles em formação são ignorados: só o fechado é imutável e auditável.
 * Duplicatas (já trazidas pelo REST) são ignoradas pelo índice único.
 */
export function createRealtimeCandleHandler(options: {
  db: PrismaClient;
  market: Market;
  instrumentIdFor: (market: Market, symbol: string) => number | undefined;
}) {
  return async function handle(event: KlineStreamEvent): Promise<number> {
    if (!event.kline.isClosed) return 0;
    const instrumentId = options.instrumentIdFor(options.market, event.symbol);
    if (instrumentId === undefined) return 0;
    return insertClosedCandles(
      options.db,
      instrumentId,
      event.interval,
      [event.kline],
      'WEBSOCKET',
    );
  };
}
