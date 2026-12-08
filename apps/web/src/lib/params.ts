import type { AssetClass, Direction, Strategy } from '@cryptoradar/core';

/** Parâmetros de URL em português e curtos: ?estrategia=swing&direcao=alta. */
export const STRATEGY_PARAM: Record<string, Strategy> = {
  day: 'DAY_TRADE',
  swing: 'SWING_TRADE',
  position: 'POSITION_TRADE',
};
export const DIRECTION_PARAM: Record<string, Direction> = {
  alta: 'BULLISH',
  baixa: 'BEARISH',
  neutro: 'NEUTRAL',
};

export function paramOf<T extends string>(map: Record<string, T>, value: T): string {
  return Object.entries(map).find(([, v]) => v === value)?.[0] ?? '';
}

/** Sem parâmetro: a preferência do visitante ou, sem ela, Swing (horizonte semanal). */
export function strategyFromParam(
  value: string | null,
  fallback: Strategy = 'SWING_TRADE',
): Strategy {
  return (value && STRATEGY_PARAM[value]) || fallback;
}

export function directionFromParam(value: string | null): Direction | null {
  return (value && DIRECTION_PARAM[value]) || null;
}

/** Seção do radar: ?secao=acoes; sem o parâmetro, criptomoedas. */
export const ASSET_CLASS_PARAM: Record<string, AssetClass> = {
  cripto: 'CRYPTO',
  acoes: 'TOKENIZED_STOCK',
};

export function assetClassFromParam(
  value: string | null,
  fallback: AssetClass = 'CRYPTO',
): AssetClass {
  return (value && ASSET_CLASS_PARAM[value]) || fallback;
}
