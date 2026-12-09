import type { Factor } from './api.ts';

/** Categorias do motor v1 (proposta 0002), na ordem de exibição. */
export const CATEGORY_LABEL = {
  trend: 'Tendência',
  momentum: 'Momento',
  volatility: 'Volatilidade',
  volume: 'Volume',
  levels: 'Suporte e resistência',
  derivatives: 'Derivativos',
} as const;
export type Category = keyof typeof CATEGORY_LABEL;

interface FactorInfo {
  category: Category;
  label: string;
  /** O que a leitura avalia, em linguagem simples. */
  description: string;
}

export const FACTOR_INFO: Record<string, FactorInfo> = {
  trend_stack: {
    category: 'trend',
    label: 'Preço, EMA 21 e EMA 50 empilhados',
    description: 'Preço > EMA 21 > EMA 50 conta como positivo; a ordem inversa, como negativo.',
  },
  trend_long: {
    category: 'trend',
    label: 'Preço vs. médias de 200',
    description: 'Preço acima (ou abaixo) da EMA 200 e da SMA 200.',
  },
  trend_cross: {
    category: 'trend',
    label: 'SMA 50 vs. SMA 200',
    description: 'Posição da média de 50 em relação à de 200.',
  },
  trend_short: {
    category: 'trend',
    label: 'EMA 9 vs. EMA 21',
    description: 'Inclinação de curto prazo.',
  },
  rsi_zone: {
    category: 'momentum',
    label: 'Zona do RSI 14',
    description:
      'Entre 55 e 70 conta como positivo; entre 30 e 45, como negativo. Extremos não pontuam.',
  },
  macd_hist: {
    category: 'momentum',
    label: 'Histograma do MACD',
    description: 'Valor (positivo ou negativo) e aceleração do histograma.',
  },
  bb_position: {
    category: 'volatility',
    label: 'Posição nas Bandas de Bollinger',
    description: 'Metade superior ou inferior das bandas; fora delas não pontua.',
  },
  volume_confirm: {
    category: 'volume',
    label: 'Confirmação por volume',
    description: 'Volume relativo ≥ 1,5 acompanha o sentido do último candle.',
  },
  level_room: {
    category: 'levels',
    label: 'Espaço até suporte/resistência',
    description: 'Razão entre a distância à resistência e a distância ao suporte.',
  },
  oi_price: {
    category: 'derivatives',
    label: 'Open interest vs. preço (24 h)',
    description: 'Open interest subindo ≥ 3% acompanha o sentido do preço.',
  },
  funding_extreme: {
    category: 'derivatives',
    label: 'Funding extremo',
    description: 'Funding muito alto ou negativo indica posições lotadas (leitura contrária).',
  },
};

const VALUE_LABEL: Record<string, string> = {
  close: 'Fechamento',
  ema9: 'EMA 9',
  ema21: 'EMA 21',
  ema50: 'EMA 50',
  ema200: 'EMA 200',
  sma50: 'SMA 50',
  sma200: 'SMA 200',
  rsi: 'RSI',
  histogram: 'Histograma',
  previousHistogram: 'Histograma anterior',
  percentB: '%B',
  relativeVolume: 'Volume relativo',
  support: 'Suporte',
  resistance: 'Resistência',
  ratio: 'Razão',
  oiChange24h: 'Variação do OI',
  priceChange24h: 'Variação do preço',
  fundingMean: 'Funding médio',
};

export function valueLabel(key: string): string {
  return VALUE_LABEL[key] ?? key;
}

/** Valores numéricos do motor (10 dígitos significativos), exibidos de forma legível. */
export function formatFactorValue(key: string, value: number | null): string {
  if (value === null) return 'indisponível';
  if (key === 'oiChange24h' || key === 'priceChange24h' || key === 'fundingMean') {
    // Frações: exibidas como percentual de variação (não é o score).
    return `${(value * 100).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}%`;
  }
  return value.toLocaleString('pt-BR', { maximumSignificantDigits: 8 });
}

export function signalLabel(signal: number | null): string {
  if (signal === null) return 'Indisponível';
  if (signal > 0) return signal >= 1 ? 'Positivo' : 'Positivo fraco';
  if (signal < 0) return signal <= -1 ? 'Negativo' : 'Negativo fraco';
  return 'Neutro';
}

export function groupByCategory(factors: readonly Factor[]) {
  const groups = new Map<Category | 'other', Factor[]>();
  for (const f of factors) {
    const cat = FACTOR_INFO[f.id]?.category ?? 'other';
    groups.set(cat, [...(groups.get(cat) ?? []), f]);
  }
  const order: (Category | 'other')[] = [...(Object.keys(CATEGORY_LABEL) as Category[]), 'other'];
  return order.flatMap((cat) => {
    const list = groups.get(cat);
    return list ? [{ category: cat, factors: list }] : [];
  });
}

/** Suporte e resistência usados pelo motor no timeframe indicado (fator level_room). */
export function engineLevels(factors: readonly Factor[] | null, tf: string) {
  const f = factors?.find((x) => x.id === 'level_room' && x.tf === tf);
  return { support: f?.values.support ?? null, resistance: f?.values.resistance ?? null };
}
