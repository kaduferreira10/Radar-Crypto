/**
 * Resumo das regras de seleção para mostrar ao visitante (página Metodologia).
 * Fonte da verdade: DEFAULT_UNIVERSE_CRITERIA e DEFAULT_STOCK_UNIVERSE_CRITERIA
 * em @cryptoradar/binance. Um teste lá compara cada número daqui com os
 * critérios reais, para o texto do site nunca ficar desatualizado.
 */
export interface UniverseRulesSummary {
  version: string;
  targetSize: number;
  /** Quem já está fica enquanto estiver até esta posição. */
  retainUntilRank: number;
  minHistoryDays: number;
  volumeWindowDays: number;
  minMedianQuoteVolumeUsd: number;
  minMedianTrades: number;
  /** Salto de preço (fração) que tira o ativo; null = regra desligada. */
  corporateEvent: { lookbackDays: number; maxJump: number } | null;
}

export const UNIVERSE_RULES: Readonly<{
  CRYPTO: UniverseRulesSummary;
  TOKENIZED_STOCK: UniverseRulesSummary;
}> = {
  CRYPTO: {
    version: '2.2.0',
    targetSize: 50,
    retainUntilRank: 60,
    minHistoryDays: 365,
    volumeWindowDays: 30,
    minMedianQuoteVolumeUsd: 2_000_000,
    minMedianTrades: 10_000,
    corporateEvent: null,
  },
  TOKENIZED_STOCK: {
    version: '1.1.0',
    targetSize: 10,
    retainUntilRank: 12,
    minHistoryDays: 90,
    volumeWindowDays: 30,
    minMedianQuoteVolumeUsd: 2_000_000,
    minMedianTrades: 10_000,
    corporateEvent: { lookbackDays: 90, maxJump: 0.4 },
  },
};
