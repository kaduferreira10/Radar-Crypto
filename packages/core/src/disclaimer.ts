/**
 * Regra de produto: o CryptoRadar é exclusivamente informativo. Este texto deve
 * acompanhar qualquer exibição de análise, score ou interpretação de IA.
 */
export const INFORMATIONAL_DISCLAIMER =
  'Conteúdo exclusivamente informativo e educacional. Não é recomendação, consultoria ' +
  'nem análise de investimento, e não é oferta de compra ou venda de nenhum ativo. ' +
  'Os dados descrevem o passado e não preveem preços: o score mede o alinhamento de ' +
  'evidências técnicas e não representa probabilidade de lucro. Criptoativos são ' +
  'voláteis e podem causar perdas. As decisões são suas.';

/**
 * Proposta 0008 (S4): acompanha toda exibição de ação tokenizada (bStock),
 * além do aviso geral.
 */
export const TOKENIZED_STOCK_DISCLAIMER =
  'Título tokenizado (bStock) emitido pela BTech Holdings, empresa do grupo Binance. ' +
  'Não dá posse direta da ação. A disponibilidade depende do país. Fora do horário ' +
  'da bolsa americana, o preço pode se afastar do preço da ação.';

export const ASSET_CLASSES = ['CRYPTO', 'TOKENIZED_STOCK'] as const;
export type AssetClass = (typeof ASSET_CLASSES)[number];
