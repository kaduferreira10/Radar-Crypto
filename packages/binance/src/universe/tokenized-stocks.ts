/**
 * Ações e ETFs tokenizados da Binance (bStocks), proposta 0008.
 *
 * A Binance não marca bStocks no exchangeInfo e o padrão do nome (base terminada
 * em "B") também pega criptomoedas. Por isso a classificação é uma LISTA
 * EXPLÍCITA, revisada à mão, com a fonte de cada item (anúncio de listagem ou
 * reportagem que o cita). Nada é classificado por adivinhação:
 *
 * - `STOCK` e `ETF` podem entrar na seção "Ações tokenizadas";
 * - `LEVERAGED_ETF` (alavancado ou inverso) nunca entra;
 * - `NEEDS_REVIEW`: listagem confirmada como bStock, mas o produto subjacente
 *   ainda não foi conferido; fica de fora das duas seções até a revisão.
 *
 * Qualquer mudança aqui muda a versão dos critérios (docs/universe.md).
 */

export type TokenizedStockKind = 'STOCK' | 'ETF' | 'LEVERAGED_ETF' | 'NEEDS_REVIEW';

export interface TokenizedStock {
  /** Nome do ativo subjacente (null enquanto não conferido). */
  name: string | null;
  kind: TokenizedStockKind;
  /** Data de abertura da negociação no Spot (UTC), segundo a fonte. */
  listedOn: string;
  source: string;
}

const LAUNCH =
  'https://coingape.com/binance-lists-circle-nvidia-tesla-bstocks-trading-pairs-is-spacex-next/';
const JUNE_23 =
  'https://www.binance.com/en/support/announcement/detail/d1343e10bc2648cd8302c83a5b1223a9';
const JUNE_30 = 'https://www.tokenpost.com/news/business/21698';
const JULY_7 = 'https://x.com/binance/status/2074403904205508795';

/** Chave: baseAsset do par na Binance (ex.: NVDAB em NVDABUSDT). */
export const TOKENIZED_STOCKS: Readonly<Record<string, TokenizedStock>> = {
  // 2026-06-11: lançamento dos bStocks
  NVDAB: { name: 'NVIDIA', kind: 'STOCK', listedOn: '2026-06-11', source: LAUNCH },
  MUB: { name: 'Micron', kind: 'STOCK', listedOn: '2026-06-11', source: LAUNCH },
  CRCLB: { name: 'Circle', kind: 'STOCK', listedOn: '2026-06-11', source: LAUNCH },
  SNDKB: { name: 'Sandisk', kind: 'STOCK', listedOn: '2026-06-11', source: LAUNCH },
  TSLAB: { name: 'Tesla', kind: 'STOCK', listedOn: '2026-06-11', source: LAUNCH },
  SPCXB: {
    name: 'SpaceX',
    kind: 'STOCK',
    listedOn: '2026-06-12',
    source: 'https://crypto.news/binance-ignites-spacex-trading-frenzy-with-new-bstocks-launch/',
  },
  // 2026-06-23 (anúncio oficial)
  AMDB: { name: 'AMD', kind: 'STOCK', listedOn: '2026-06-23', source: JUNE_23 },
  EWYB: {
    name: 'iShares MSCI South Korea ETF',
    kind: 'ETF',
    listedOn: '2026-06-23',
    source: JUNE_23,
  },
  INTCB: { name: 'Intel', kind: 'STOCK', listedOn: '2026-06-23', source: JUNE_23 },
  MSTRB: { name: 'Strategy', kind: 'STOCK', listedOn: '2026-06-23', source: JUNE_23 },
  // 2026-06-30
  LITEB: { name: 'Lumentum', kind: 'STOCK', listedOn: '2026-06-30', source: JUNE_30 },
  METAB: { name: 'Meta', kind: 'STOCK', listedOn: '2026-06-30', source: JUNE_30 },
  MSFTB: { name: 'Microsoft', kind: 'STOCK', listedOn: '2026-06-30', source: JUNE_30 },
  PLTRB: { name: 'Palantir', kind: 'STOCK', listedOn: '2026-06-30', source: JUNE_30 },
  QQQB: { name: 'Invesco QQQ (Nasdaq-100)', kind: 'ETF', listedOn: '2026-06-30', source: JUNE_30 },
  // 2026-07-07
  COINB: { name: 'Coinbase', kind: 'STOCK', listedOn: '2026-07-07', source: JULY_7 },
  GLWB: { name: 'Corning', kind: 'STOCK', listedOn: '2026-07-07', source: JULY_7 },
  GOOGLB: { name: 'Alphabet (Google)', kind: 'STOCK', listedOn: '2026-07-07', source: JULY_7 },
  NBISB: { name: 'Nebius', kind: 'STOCK', listedOn: '2026-07-07', source: JULY_7 },
  QCOMB: { name: 'Qualcomm', kind: 'STOCK', listedOn: '2026-07-07', source: JULY_7 },
  SPYB: { name: 'SPDR S&P 500 ETF', kind: 'ETF', listedOn: '2026-07-07', source: JULY_7 },
  WDCB: { name: 'Western Digital', kind: 'STOCK', listedOn: '2026-07-07', source: JULY_7 },
  SOXLB: {
    name: 'Direxion Daily Semiconductor Bull 3x',
    kind: 'LEVERAGED_ETF',
    listedOn: '2026-07-07',
    source: JULY_7,
  },
  CBRSB: { name: null, kind: 'NEEDS_REVIEW', listedOn: '2026-07-07', source: JULY_7 },
  DRAMB: { name: null, kind: 'NEEDS_REVIEW', listedOn: '2026-07-07', source: JULY_7 },
  // 2026-07-13
  SKHYB: {
    name: 'SK hynix',
    kind: 'STOCK',
    listedOn: '2026-07-13',
    source: 'https://tradersunion.com/news/brokers-news/show/2658514-binance-to-list-sk-hynix/',
  },
  // 2026-11-19
  ANTB: {
    name: 'Anthropic',
    kind: 'STOCK',
    listedOn: '2026-11-19',
    source: 'https://crypto.news/cz-announces-tokenized-anthropic-stock-launch/',
  },
};

/** Primeiro dia de negociação de bStocks na Binance (2026-06-11). */
export const BSTOCKS_LAUNCH_TIME = Date.UTC(2026, 5, 11);

/**
 * Pares com base terminada em "B", listados depois do lançamento dos bStocks,
 * que já foram conferidos e SÃO criptomoedas. Vazia por enquanto.
 */
export const REVIEWED_CRYPTO_BASE_ASSETS: readonly string[] = [];
