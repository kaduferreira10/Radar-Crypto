/**
 * Glossário em português simples. Educação sobre o que cada medida descreve,
 * sem dizer o que fazer com ela (conteúdo educativo, não recomendação).
 */
export interface GlossaryEntry {
  id: string;
  term: string;
  text: string;
}

export const GLOSSARY: readonly GlossaryEntry[] = [
  {
    id: 'alinhamento',
    term: 'Alinhamento (score)',
    text: 'Quanto as evidências técnicas disponíveis apontam para o mesmo lado, de −100 (todas negativas) a +100 (todas positivas). Mede concordância entre indicadores, não probabilidade nem retorno esperado.',
  },
  {
    id: 'cobertura',
    term: 'Cobertura',
    text: 'Parte do peso total dos fatores que tinha dados suficientes. Abaixo de 60% o radar não publica leitura, porque a leitura estaria apoiada em poucas evidências.',
  },
  {
    id: 'verificacoes',
    term: 'Verificações',
    text: 'Cada fator avaliado em cada um dos dois timeframes do horizonte. São 11 fatores por timeframe quando há dados de derivativos (só em 1h, 4h e 1d) e 9 sem eles: o horizonte Semanal chega a 22 verificações; Diário e Mensal, a 20.',
  },
  {
    id: 'timeframe',
    term: 'Timeframe (principal e gatilho)',
    text: 'A duração de cada candle analisado. Cada horizonte olha um timeframe principal (peso 0,6), que dá o contexto, e um de gatilho (peso 0,4), mais curto.',
  },
  {
    id: 'ema',
    term: 'EMA e SMA (médias móveis)',
    text: 'Médias dos fechamentos recentes. A exponencial (EMA) dá mais peso aos candles novos; a simples (SMA) pesa todos igual. Preço acima das médias, e médias curtas acima das longas, descrevem tendência de alta.',
  },
  {
    id: 'rsi',
    term: 'RSI 14',
    text: 'Índice de força relativa: compara a média das altas com a das quedas nos últimos 14 candles, de 0 a 100. Acima de 70 costuma ser chamado de sobrecompra; abaixo de 30, de sobrevenda.',
  },
  {
    id: 'macd',
    term: 'MACD',
    text: 'Diferença entre duas médias exponenciais (12 e 26) e sua média de 9. O histograma mostra se essa diferença está crescendo ou diminuindo, isto é, se o movimento ganha ou perde força.',
  },
  {
    id: 'bollinger',
    term: 'Bandas de Bollinger',
    text: 'Uma média de 20 candles com faixas a 2 desvios-padrão acima e abaixo. Mostram onde o preço está em relação à sua variação recente; bandas estreitas indicam volatilidade comprimida.',
  },
  {
    id: 'atr',
    term: 'ATR',
    text: 'Amplitude média verdadeira: o tamanho médio do movimento de um candle, contando saltos entre um candle e outro. Como percentual do preço, permite comparar a volatilidade de ativos diferentes.',
  },
  {
    id: 'volume-relativo',
    term: 'Volume relativo',
    text: 'Volume do último candle dividido pela média dos 20 anteriores. Acima de 1,5, o movimento do candle veio com participação acima do normal.',
  },
  {
    id: 'obv',
    term: 'OBV (saldo de volume)',
    text: 'Soma o volume dos candles que fecharam em alta e subtrai o dos que fecharam em queda. Quando sobe junto com o preço, o fluxo acompanha o movimento; quando discorda, não acompanha.',
  },
  {
    id: 'suporte-resistencia',
    term: 'Suporte e resistência',
    text: 'Faixas de preço onde o ativo fez topos (resistência) ou fundos (suporte) repetidos. O motor estima esses níveis a partir de pivôs e da volatilidade; são referências aproximadas, não preços garantidos.',
  },
  {
    id: 'divergencia',
    term: 'Divergência',
    text: 'Quando preço e um oscilador como o RSI contam histórias diferentes, por exemplo o preço faz um topo mais alto e o RSI um topo mais baixo. Descreve perda de força do movimento; não indica quando ou se ele muda.',
  },
  {
    id: 'open-interest',
    term: 'Open interest',
    text: 'Quantidade de contratos futuros em aberto. Subindo junto com o preço, mais posições estão sendo abertas no sentido do movimento.',
  },
  {
    id: 'funding',
    term: 'Funding',
    text: 'Taxa paga periodicamente entre compradores e vendedores de contratos perpétuos. Muito alta indica muitas posições compradas; negativa, muitas vendidas.',
  },
  {
    id: 'drawdown',
    term: 'Drawdown máximo',
    text: 'A maior queda, em percentual, de um topo até um fundo posterior dentro de uma janela de tempo. Descreve o pior trecho do passado; não projeta o futuro.',
  },
  {
    id: 'beta',
    term: 'Beta contra o BTC',
    text: 'Quanto o ativo costumou se mover para cada 1% de movimento do bitcoin na janela. Beta 1,5 quer dizer movimentos historicamente 50% maiores que os do BTC.',
  },
  {
    id: 'calibracao',
    term: 'Calibração',
    text: 'Comparação entre o que o radar disse (faixa de alinhamento) e o que o preço fez depois, com todas as análises, inclusive as que não se confirmaram. Passado não garante resultado futuro.',
  },
];

/** Fator do motor → verbete do glossário que o explica. */
export const FACTOR_GLOSSARY: Record<string, string> = {
  trend_stack: 'ema',
  trend_long: 'ema',
  trend_cross: 'ema',
  trend_short: 'ema',
  rsi_zone: 'rsi',
  macd_hist: 'macd',
  bb_position: 'bollinger',
  volume_confirm: 'volume-relativo',
  level_room: 'suporte-resistencia',
  oi_price: 'open-interest',
  funding_extreme: 'funding',
};

export const glossaryHref = (id: string) => `/metodologia#glossario-${id}`;
