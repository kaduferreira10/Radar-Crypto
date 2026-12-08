import { SPOT_WEIGHTS } from '../endpoints.ts';
import type { Kline } from '../kline.ts';
import type { SpotMarketClient } from '../rest/spot.ts';
import type { UsdmMarketClient, UsdmSymbol } from '../rest/usdm.ts';
import {
  cheapExclusion,
  DEFAULT_UNIVERSE_CRITERIA,
  listedBaseAssets,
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
  /** Opcional. Se faltar ou falhar, a seleção segue só com Spot. */
  usdm?: UsdmMarketClient | undefined;
  now: number;
  criteria?: UniverseCriteria;
  /** Universo vigente (símbolos Spot), para a histerese. */
  previousMembers?: readonly string[];
  /**
   * Primeiro candle diário já conhecido (não muda): evita uma requisição por
   * par nas seleções seguintes.
   */
  knownFirstDailyOpenTime?: Readonly<Record<string, number>>;
  onProgress?: (done: number, total: number) => void;
}

export interface CollectUniverseStats {
  /** Peso REQUEST_WEIGHT gasto no Spot (exchangeInfo + klines). */
  spotWeight: number;
  klineRequests: number;
  candidates: number;
  /** Futures pedido mas indisponível (ex.: bloqueio regional): nome do erro. */
  perpetualUnavailable: string | null;
}

/**
 * Coleta os dados públicos necessários e executa `selectUniverse`.
 * Custo no Spot: 20 (exchangeInfo) + 2 por candidato (30 candles diários) e
 * + 2 por candidato sem primeiro candle conhecido. Não grava nada.
 */
export async function collectUniverse(
  options: CollectUniverseOptions,
): Promise<
  UniverseResult & { stats: CollectUniverseStats; firstDailyOpenTime: Record<string, number> }
> {
  const criteria = options.criteria ?? DEFAULT_UNIVERSE_CRITERIA;
  const asOf = startOfUtcDay(options.now);
  const spotInfo = await options.spot.exchangeInfo();
  const stats: CollectUniverseStats = {
    spotWeight: SPOT_WEIGHTS.exchangeInfo,
    klineRequests: 0,
    candidates: 0,
    perpetualUnavailable: null,
  };

  let usdmSymbols: UsdmSymbol[] | undefined;
  if (options.usdm) {
    try {
      usdmSymbols = (await options.usdm.exchangeInfo()).symbols;
    } catch (error) {
      if (criteria.requirePerpetual) throw error;
      stats.perpetualUnavailable = error instanceof Error ? error.name : 'Error';
    }
  }

  const listed = listedBaseAssets(spotInfo.symbols);
  // Só buscamos candles de quem passa nos filtros baratos.
  const toFetch = spotInfo.symbols
    .filter((s) => cheapExclusion(s, listed, criteria) === null)
    .sort((a, b) => a.symbol.localeCompare(b.symbol));
  stats.candidates = toFetch.length;

  const dailyKlines: Record<string, Kline[]> = {};
  const firstDailyOpenTime: Record<string, number> = {};
  let done = 0;
  for (const { symbol } of toFetch) {
    const known = options.knownFirstDailyOpenTime?.[symbol];
    if (known !== undefined) {
      firstDailyOpenTime[symbol] = known;
    } else {
      const [first] = await options.spot.klines({
        symbol,
        interval: '1d',
        startTime: 0,
        limit: 1,
      });
      stats.klineRequests += 1;
      stats.spotWeight += SPOT_WEIGHTS.klines;
      if (first) firstDailyOpenTime[symbol] = first.openTime;
    }
    // Recém-listado demais: nem busca a janela (economiza peso).
    const firstOpen = firstDailyOpenTime[symbol];
    if (firstOpen !== undefined && asOf - firstOpen >= criteria.minHistoryDays * DAY_MS) {
      // Janela do volume ou, se maior, a da detecção de evento corporativo
      // (mesmo peso: até 100 candles custam o mesmo).
      const days = Math.max(criteria.volumeWindowDays, criteria.corporateEvent.lookbackDays);
      dailyKlines[symbol] = await options.spot.klines({
        symbol,
        interval: '1d',
        startTime: asOf - days * DAY_MS,
        endTime: asOf - 1,
        limit: days,
      });
      stats.klineRequests += 1;
      stats.spotWeight += SPOT_WEIGHTS.klines;
    } else if (firstOpen !== undefined) {
      dailyKlines[symbol] = []; // selectUniverse registra INSUFFICIENT_HISTORY
    }
    options.onProgress?.(++done, toFetch.length);
  }

  const input: UniverseInput = {
    asOf,
    spotSymbols: spotInfo.symbols,
    usdmSymbols,
    dailyKlines,
    firstDailyOpenTime,
    previousMembers: options.previousMembers,
  };
  return { ...selectUniverse(input, criteria), stats, firstDailyOpenTime };
}
