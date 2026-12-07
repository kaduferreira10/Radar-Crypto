import type { Kline } from '../kline.ts';
import type { SpotMarketClient } from '../rest/spot.ts';
import type { UsdmMarketClient } from '../rest/usdm.ts';
import {
  DEFAULT_UNIVERSE_CRITERIA,
  selectUniverse,
  type UniverseCriteria,
  type UniverseInput,
  type UniverseResult,
} from './select.ts';

const DAY_MS = 86_400_000;

/** Início do dia UTC que contém `epochMs`. */
export function startOfUtcDay(epochMs: number): number {
  return Math.floor(epochMs / DAY_MS) * DAY_MS;
}

export interface CollectUniverseOptions {
  spot: SpotMarketClient;
  usdm: UsdmMarketClient;
  now: number;
  criteria?: UniverseCriteria;
  onProgress?: (done: number, total: number) => void;
}

/**
 * Coleta os dados públicos necessários e executa `selectUniverse`.
 * Custo aproximado: 21 de peso para os dois exchangeInfo + 4 por candidato
 * (dois pedidos de klines Spot de peso 2). Exige acesso de rede à Binance.
 */
export async function collectUniverse(options: CollectUniverseOptions): Promise<UniverseResult> {
  const criteria = options.criteria ?? DEFAULT_UNIVERSE_CRITERIA;
  const asOf = startOfUtcDay(options.now);
  const [spotInfo, usdmInfo] = await Promise.all([
    options.spot.exchangeInfo(),
    options.usdm.exchangeInfo(),
  ]);

  const perpSymbols = new Set(
    usdmInfo.symbols.filter((s) => s.contractType === 'PERPETUAL').map((s) => s.symbol),
  );
  const excluded = new Set(criteria.excludedBaseAssets.map((a) => a.toUpperCase()));
  // Só buscamos candles de quem pode passar nos filtros baratos.
  const toFetch = spotInfo.symbols.filter(
    (s) =>
      s.quoteAsset === criteria.quoteAsset &&
      s.status === 'TRADING' &&
      s.isSpotTradingAllowed &&
      !excluded.has(s.baseAsset.toUpperCase()) &&
      perpSymbols.has(criteria.perpetualAliases[s.symbol] ?? s.symbol),
  );

  const dailyKlines: Record<string, Kline[]> = {};
  const firstDailyOpenTime: Record<string, number> = {};
  let done = 0;
  for (const { symbol } of toFetch) {
    const [first] = await options.spot.klines({ symbol, interval: '1d', startTime: 0, limit: 1 });
    if (first) firstDailyOpenTime[symbol] = first.openTime;
    dailyKlines[symbol] = await options.spot.klines({
      symbol,
      interval: '1d',
      startTime: asOf - criteria.volumeWindowDays * DAY_MS,
      endTime: asOf - 1,
      limit: criteria.volumeWindowDays,
    });
    options.onProgress?.(++done, toFetch.length);
  }

  const input: UniverseInput = {
    asOf,
    spotSymbols: spotInfo.symbols,
    usdmSymbols: usdmInfo.symbols,
    dailyKlines,
    firstDailyOpenTime,
  };
  return selectUniverse(input, criteria);
}
