import { StrategySchema, type AssetClass, type Interval, type Strategy } from '@cryptoradar/core';
import { useQueries, useQuery } from '@tanstack/react-query';
import { api } from './api.ts';

/** Candles pedidos à API: 150 visíveis + aquecimento da EMA 200 (450 barras). */
export const CANDLE_LIMIT = 600;
/** Análises do histórico pedidas por ativo e estratégia. */
export const HISTORY_LIMIT = 500;

/**
 * Consultas compartilhadas. As chaves são as mesmas em todas as páginas, então
 * o radar, o ativo, as mudanças e a calibração reaproveitam o mesmo cache.
 */
export function useRadar(strategy: Strategy, assetClass: AssetClass = 'CRYPTO') {
  return useQuery({
    queryKey: ['radar', strategy, assetClass],
    queryFn: ({ signal }) => api.radar(strategy, assetClass, signal),
    // Preço = último fechamento de 15m; atualizado a cada 60 s (sem preço "ao vivo", F3).
    refetchInterval: 60_000,
  });
}

/** Radar das três estratégias (mapa ativo × estratégia). */
export function useAllRadars(assetClass: AssetClass, enabled = true) {
  return useQueries({
    queries: StrategySchema.options.map((strategy) => ({
      queryKey: ['radar', strategy, assetClass],
      queryFn: ({ signal }: { signal: AbortSignal }) => api.radar(strategy, assetClass, signal),
      refetchInterval: 60_000,
      enabled,
    })),
  });
}

export function useHistories(symbols: readonly string[], strategy: Strategy) {
  return useQueries({
    queries: symbols.map((symbol) => ({
      queryKey: ['history', symbol, strategy],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.history(symbol, strategy, HISTORY_LIMIT, signal),
    })),
  });
}

export function useCandlesFor(symbols: readonly string[], interval: Interval | undefined) {
  return useQueries({
    queries: symbols.map((symbol) => ({
      queryKey: ['candles', symbol, interval],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.candles(symbol, interval!, CANDLE_LIMIT, signal),
      enabled: interval !== undefined,
      refetchInterval: 60_000,
    })),
  });
}

/** Progresso de um conjunto de consultas (para "Carregando 12 de 50…"). */
export function progressOf(results: readonly { isPending: boolean; isError: boolean }[]) {
  const done = results.filter((r) => !r.isPending).length;
  return {
    done,
    total: results.length,
    failed: results.filter((r) => r.isError).length,
    complete: done === results.length,
  };
}
