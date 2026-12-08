import { compareNonNegativeDecimals } from '../decimal.ts';
import type { Kline } from '../kline.ts';
import type { SpotSymbol } from '../rest/spot.ts';
import type { UsdmSymbol } from '../rest/usdm.ts';
import {
  BSTOCKS_LAUNCH_TIME,
  REVIEWED_CRYPTO_BASE_ASSETS,
  TOKENIZED_STOCKS,
  type TokenizedStock,
} from './tokenized-stocks.ts';

/**
 * Seleção do universo de moedas acompanhadas (proposta 0007, critérios v2).
 *
 * Usa SOMENTE dados públicos do Spot. O perpétuo de Futures é opcional: quando
 * os dados de Futures são fornecidos, ele é apenas ASSOCIADO a quem já foi
 * selecionado (para os fatores de derivativos), nunca decide quem entra.
 *
 * Função pura e determinística: mesma entrada → mesma saída. Cada exclusão traz
 * o motivo, para que a escolha seja auditável e reproduzível. Critérios
 * documentados em docs/universe.md.
 */

/** Stablecoins, moedas fiduciárias e tokens lastreados em ouro (editável, documentada). */
export const DEFAULT_EXCLUDED_BASE_ASSETS: readonly string[] = [
  // stablecoins de dólar
  'USDC',
  'FDUSD',
  'TUSD',
  'USDP',
  'DAI',
  'BUSD',
  'USDE',
  'PYUSD',
  'USD1',
  'RLUSD',
  'BFUSD',
  'XUSD',
  'USDS',
  // moedas fiduciárias e stablecoins não-dólar
  'EUR',
  'EURI',
  'AEUR',
  'GBP',
  'TRY',
  'BRL',
  // lastreados em ouro
  'PAXG',
  'XAUT',
];

/**
 * Versões "embrulhadas" ou de staking líquido de outra moeda já acompanhada
 * (duplicariam o mesmo preço). Editável, documentada.
 */
export const DEFAULT_WRAPPED_BASE_ASSETS: readonly string[] = ['WBTC', 'WBETH', 'BETH', 'BNSOL'];

/**
 * Sufixos dos tokens alavancados da Binance, que sempre existiram em PARES
 * (XUP/XDOWN, XBULL/XBEAR). Só é tratado como alavancado quem tem o par
 * correspondente listado: assim JUP não é confundido com um token "J UP".
 */
export const LEVERAGED_SUFFIX_PAIRS: readonly (readonly [string, string])[] = [
  ['UP', 'DOWN'],
  ['BULL', 'BEAR'],
];

/** Seção do radar: as criptomoedas ou as ações tokenizadas (proposta 0008). */
export type UniverseSegment = 'CRYPTO' | 'TOKENIZED_STOCK';

export interface UniverseCriteria {
  /** Versão dos critérios; muda a cada alteração de regra ou valor. */
  version: string;
  segment: UniverseSegment;
  quoteAsset: string;
  targetSize: number;
  /** Janela (dias) do volume e dos negócios medianos. */
  volumeWindowDays: number;
  /** Histórico mínimo (dias) no Spot, contado a partir do primeiro candle diário. */
  minHistoryDays: number;
  /** Volume mediano diário mínimo, em ativo de cotação (string decimal). */
  minMedianQuoteVolume: string;
  /** Número mediano mínimo de negócios por dia. */
  minMedianTrades: number;
  /**
   * Histerese: quem já está no universo permanece enquanto estiver entre os
   * `retainUntilRank` primeiros elegíveis. Novatos só entram até `targetSize`.
   */
  retainUntilRank: number;
  /**
   * Detecção objetiva de ativo atrelado ao dólar: todos os fechamentos dentro
   * de 1 ± `band` E variação diária mediana (máx − mín) / fechamento ≤ `maxMedianRange`.
   */
  pegged: { band: number; maxMedianRange: number };
  excludedBaseAssets: readonly string[];
  wrappedBaseAssets: readonly string[];
  /** Exigir perpétuo para entrar (comportamento antigo). Padrão: false. */
  requirePerpetual: boolean;
  /** Idade mínima (dias) do perpétuo para ser ASSOCIADO (ou exigido). */
  minPerpetualAgeDays: number;
  /**
   * Associações explícitas Spot → perpétuo quando os símbolos diferem
   * (ex.: contratos com multiplicador). Vazio por padrão: sem adivinhar.
   */
  perpetualAliases: Readonly<Record<string, string>>;
  /** Lista explícita de bStocks (tokenized-stocks.ts). */
  tokenizedStocks: Readonly<Record<string, TokenizedStock>>;
  /**
   * Pares com base terminada em "B" listados a partir deste instante e fora das
   * listas ficam PENDING_CLASSIFICATION (podem ser bStocks ainda não conferidos).
   */
  stockListingsSince: number;
  /** Bases terminadas em "B", listadas depois do lançamento, já conferidas como cripto. */
  reviewedCryptoBaseAssets: readonly string[];
  /**
   * Evento corporativo (proposta 0009, E2): um dia cujo fechamento ou abertura
   * se afasta mais que `maxJump` do fechamento anterior, dentro dos últimos
   * `lookbackDays` dias, tira o ativo da seleção. `lookbackDays` 0 desliga.
   */
  corporateEvent: { lookbackDays: number; maxJump: number };
}

export const DEFAULT_UNIVERSE_CRITERIA: UniverseCriteria = {
  version: '2.2.0',
  segment: 'CRYPTO',
  quoteAsset: 'USDT',
  targetSize: 50,
  volumeWindowDays: 30,
  minHistoryDays: 365,
  minMedianQuoteVolume: '2000000',
  minMedianTrades: 10_000,
  retainUntilRank: 60,
  pegged: { band: 0.03, maxMedianRange: 0.01 },
  excludedBaseAssets: DEFAULT_EXCLUDED_BASE_ASSETS,
  wrappedBaseAssets: DEFAULT_WRAPPED_BASE_ASSETS,
  requirePerpetual: false,
  minPerpetualAgeDays: 90,
  perpetualAliases: {},
  tokenizedStocks: TOKENIZED_STOCKS,
  stockListingsSince: BSTOCKS_LAUNCH_TIME,
  reviewedCryptoBaseAssets: REVIEWED_CRYPTO_BASE_ASSETS,
  // Desligado para criptomoedas: não têm desdobramento de ações.
  corporateEvent: { lookbackDays: 0, maxJump: 0.4 },
};

/**
 * Seção "Ações tokenizadas" (proposta 0008, critérios v1.0.0): só bStocks da
 * lista explícita (ação ou ETF comum), até 10, com 90 dias de histórico e os
 * mesmos mínimos de liquidez das criptomoedas. Sem Futures.
 */
export const DEFAULT_STOCK_UNIVERSE_CRITERIA: UniverseCriteria = {
  ...DEFAULT_UNIVERSE_CRITERIA,
  version: '1.1.0',
  segment: 'TOKENIZED_STOCK',
  targetSize: 10,
  retainUntilRank: 12,
  minHistoryDays: 90,
  // v1.1.0: desdobramento/evento corporativo tira a ação por 90 dias (proposta 0009).
  corporateEvent: { lookbackDays: 90, maxJump: 0.4 },
};

export type ExclusionReason =
  | 'SPOT_NOT_TRADING'
  | 'EXCLUDED_BASE_ASSET'
  | 'WRAPPED_ASSET'
  | 'LEVERAGED_TOKEN'
  | 'NO_PERPETUAL'
  | 'PERPETUAL_NOT_TRADING'
  | 'PERPETUAL_TOO_NEW'
  | 'MISSING_DAILY_KLINES'
  | 'INCOMPLETE_VOLUME_WINDOW'
  | 'INSUFFICIENT_HISTORY'
  | 'ZERO_VOLUME_DAY'
  | 'PEGGED_PRICE'
  | 'LOW_VOLUME'
  | 'LOW_TRADES'
  | 'BELOW_CUTOFF'
  /** bStock (lista explícita): fica fora do ranking das criptomoedas. */
  | 'TOKENIZED_STOCK'
  /** Pode ser bStock ainda não conferido (ou bStock cujo produto falta conferir). */
  | 'PENDING_CLASSIFICATION'
  /** Salto de preço típico de desdobramento: fica fora até ter histórico depois dele. */
  | 'CORPORATE_EVENT';

export interface UniverseInput {
  /** Instante de referência (epoch ms): início do dia UTC atual. */
  asOf: number;
  spotSymbols: readonly SpotSymbol[];
  /** Opcional: sem ele (Futures desligado ou indisponível), ninguém recebe perpétuo. */
  usdmSymbols?: readonly UsdmSymbol[] | undefined;
  /** Candles diários Spot (fechados) cobrindo a janela, por símbolo. */
  dailyKlines: Readonly<Record<string, readonly Kline[]>>;
  /** openTime do primeiro candle diário Spot existente, por símbolo. */
  firstDailyOpenTime: Readonly<Record<string, number>>;
  /** Símbolos Spot do universo vigente (para a histerese). Vazio na primeira seleção. */
  previousMembers?: readonly string[] | undefined;
}

export interface UniverseMember {
  rank: number;
  spotSymbol: string;
  /** null: sem perpétuo associado (Futures desligado, inexistente ou recente demais). */
  usdmSymbol: string | null;
  baseAsset: string;
  medianQuoteVolume: string;
  medianTrades: number;
  firstDailyOpenTime: number;
  perpetualOnboardDate: number | null;
  /** Posição entre todos os elegíveis, antes do corte. */
  eligibleRank: number;
  /** true quando ficou por histerese (posição entre targetSize e retainUntilRank). */
  retained: boolean;
}

export interface UniverseExclusion {
  spotSymbol: string;
  reason: ExclusionReason;
}

export interface UniverseResult {
  asOf: number;
  criteria: UniverseCriteria;
  /** `SPOT_ONLY` quando nenhum dado de Futures foi fornecido. */
  method: 'SPOT_ONLY' | 'SPOT_WITH_PERPETUAL';
  members: UniverseMember[];
  excluded: UniverseExclusion[];
  /** Quantos pares passaram em todos os filtros (antes do corte por ranking). */
  eligibleCount: number;
}

const DAY_MS = 86_400_000;

/** Mediana exata de decimais não negativos (média dos centrais com aritmética de string). */
export function medianDecimal(values: readonly string[]): string {
  if (values.length === 0) throw new RangeError('mediana de lista vazia');
  const sorted = [...values].sort(compareNonNegativeDecimals);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] as string;
  return halfSum(sorted[mid - 1] as string, sorted[mid] as string);
}

/** Mediana de números (para contagens e razões usadas só em classificação). */
export function medianNumber(values: readonly number[]): number {
  if (values.length === 0) throw new RangeError('mediana de lista vazia');
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** (a + b) / 2 para decimais não negativos, exato, via BigInt. */
function halfSum(a: string, b: string): string {
  const scale = Math.max(fracLen(a), fracLen(b)) + 1;
  const sum = toScaled(a, scale) + toScaled(b, scale);
  return fromScaled(sum / 2n, scale);
}

function fracLen(v: string): number {
  return v.split('.')[1]?.length ?? 0;
}

function toScaled(v: string, scale: number): bigint {
  const [i = '0', f = ''] = v.split('.');
  return BigInt(i + f.padEnd(scale, '0'));
}

function fromScaled(v: bigint, scale: number): string {
  const s = v.toString().padStart(scale + 1, '0');
  const int = s.slice(0, s.length - scale);
  const frac = s.slice(s.length - scale).replace(/0+$/, '');
  return frac ? `${int}.${frac}` : int;
}

/** Ativos base listados no Spot (qualquer cotação), para a regra de alavancados. */
export function listedBaseAssets(spotSymbols: readonly SpotSymbol[]): Set<string> {
  return new Set(spotSymbols.map((s) => s.baseAsset.toUpperCase()));
}

/** Token alavancado: tem sufixo de alavancagem E o "irmão" do par também está listado. */
export function isLeveragedToken(baseAsset: string, listed: ReadonlySet<string>): boolean {
  const base = baseAsset.toUpperCase();
  for (const [a, b] of LEVERAGED_SUFFIX_PAIRS) {
    for (const [suffix, sibling] of [
      [a, b],
      [b, a],
    ] as const) {
      if (base.length > suffix.length && base.endsWith(suffix)) {
        const prefix = base.slice(0, -suffix.length);
        if (listed.has(prefix + sibling)) return true;
      }
    }
  }
  return false;
}

function spotPermitted(spot: SpotSymbol): boolean {
  const perms = new Set([...(spot.permissions ?? []), ...(spot.permissionSets ?? []).flat()]);
  // Sem informação de permissões: decide só por isSpotTradingAllowed.
  return perms.size === 0 || perms.has('SPOT');
}

/**
 * Filtros baratos (sem candles). Retorna o motivo de exclusão, `null` se o par
 * segue para a análise de candles, ou `'OUT_OF_SCOPE'` se nem entra na lista
 * (cotação diferente). Usado também pela coleta para evitar requisições inúteis.
 */
export function cheapExclusion(
  spot: SpotSymbol,
  listed: ReadonlySet<string>,
  criteria: UniverseCriteria,
): ExclusionReason | 'OUT_OF_SCOPE' | null {
  if (spot.quoteAsset !== criteria.quoteAsset) return 'OUT_OF_SCOPE';
  if (spot.status !== 'TRADING' || !spot.isSpotTradingAllowed || !spotPermitted(spot)) {
    return 'SPOT_NOT_TRADING';
  }
  const base = spot.baseAsset.toUpperCase();
  const stock = criteria.tokenizedStocks[base];
  if (criteria.segment === 'CRYPTO') {
    if (stock) return 'TOKENIZED_STOCK';
  } else {
    if (!stock) return 'OUT_OF_SCOPE';
    if (stock.kind === 'LEVERAGED_ETF') return 'LEVERAGED_TOKEN';
    if (stock.kind === 'NEEDS_REVIEW') return 'PENDING_CLASSIFICATION';
    return null;
  }
  if (criteria.excludedBaseAssets.some((a) => a.toUpperCase() === base)) {
    return 'EXCLUDED_BASE_ASSET';
  }
  if (criteria.wrappedBaseAssets.some((a) => a.toUpperCase() === base)) return 'WRAPPED_ASSET';
  if (isLeveragedToken(base, listed)) return 'LEVERAGED_TOKEN';
  return null;
}

/**
 * Par que pode ser um bStock ainda fora da lista: base terminada em "B",
 * primeiro candle a partir do lançamento dos bStocks e não conferido como
 * cripto. Fica fora das criptomoedas até alguém revisar (aviso no painel).
 */
export function isUnclassifiedStockCandidate(
  baseAsset: string,
  firstDailyOpenTime: number,
  criteria: UniverseCriteria,
): boolean {
  const base = baseAsset.toUpperCase();
  return (
    criteria.segment === 'CRYPTO' &&
    base.length >= 3 &&
    base.endsWith('B') &&
    firstDailyOpenTime >= criteria.stockListingsSince &&
    criteria.tokenizedStocks[base] === undefined &&
    !criteria.reviewedCryptoBaseAssets.some((a) => a.toUpperCase() === base)
  );
}

/** Preço preso a 1 USDT, medido nos candles da janela (classificação, não valor gravado). */
export function looksPegged(klines: readonly Kline[], pegged: UniverseCriteria['pegged']): boolean {
  if (klines.length === 0) return false;
  const closes = klines.map((k) => Number(k.close));
  if (!closes.every((c) => Math.abs(c - 1) <= pegged.band)) return false;
  const ranges = klines.map((k) => (Number(k.high) - Number(k.low)) / Number(k.close));
  return medianNumber(ranges) <= pegged.maxMedianRange;
}

/**
 * Dias (openTime) em que o fechamento ou a abertura se afasta mais que
 * `maxJump` do fechamento do candle anterior. Exemplo real: SNDKBUSDT em
 * 20/11/2026, fechamento anterior 748,96 e fechamento 81,01 (−89%).
 */
export function corporateEventDays(klines: readonly Kline[], maxJump: number): number[] {
  const sorted = [...klines].sort((a, b) => a.openTime - b.openTime);
  const days: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = Number(sorted[i - 1]!.close);
    const k = sorted[i]!;
    if (!(prev > 0)) continue;
    const jump = Math.max(
      Math.abs(Number(k.close) / prev - 1),
      Math.abs(Number(k.open) / prev - 1),
    );
    if (jump > maxJump) days.push(k.openTime);
  }
  return days;
}

interface Candidate {
  spot: SpotSymbol;
  median: string;
  medianTrades: number;
  firstOpen: number;
  perp: UsdmSymbol | null;
}

export function selectUniverse(
  input: UniverseInput,
  criteria: UniverseCriteria = DEFAULT_UNIVERSE_CRITERIA,
): UniverseResult {
  if (!Number.isInteger(criteria.targetSize) || criteria.targetSize < 1) {
    throw new RangeError('targetSize deve ser inteiro positivo');
  }
  if (criteria.retainUntilRank < criteria.targetSize) {
    throw new RangeError('retainUntilRank deve ser ≥ targetSize');
  }
  if (criteria.requirePerpetual && !input.usdmSymbols) {
    throw new RangeError('requirePerpetual exige os dados de Futures');
  }
  const listed = listedBaseAssets(input.spotSymbols);
  const perps = new Map((input.usdmSymbols ?? []).map((s) => [s.symbol, s]));
  const excluded: UniverseExclusion[] = [];
  const candidates: Candidate[] = [];
  const windowStart = input.asOf - criteria.volumeWindowDays * DAY_MS;

  /** Perpétuo associável (mesmo símbolo ou alias), ou o motivo de não ser. */
  const perpetualFor = (spot: SpotSymbol): { perp: UsdmSymbol } | { reason: ExclusionReason } => {
    const perp = perps.get(criteria.perpetualAliases[spot.symbol] ?? spot.symbol);
    if (!perp || perp.contractType !== 'PERPETUAL' || perp.quoteAsset !== criteria.quoteAsset) {
      return { reason: 'NO_PERPETUAL' };
    }
    if (perp.status !== 'TRADING') return { reason: 'PERPETUAL_NOT_TRADING' };
    if (input.asOf - perp.onboardDate < criteria.minPerpetualAgeDays * DAY_MS) {
      return { reason: 'PERPETUAL_TOO_NEW' };
    }
    return { perp };
  };

  const spotSorted = [...input.spotSymbols].sort((a, b) => a.symbol.localeCompare(b.symbol));
  for (const spot of spotSorted) {
    const exclude = (reason: ExclusionReason) => excluded.push({ spotSymbol: spot.symbol, reason });

    const cheap = cheapExclusion(spot, listed, criteria);
    if (cheap === 'OUT_OF_SCOPE') continue; // fora do escopo: não listado
    if (cheap) {
      exclude(cheap);
      continue;
    }

    let perp: UsdmSymbol | null = null;
    if (input.usdmSymbols) {
      const found = perpetualFor(spot);
      if ('reason' in found) {
        if (criteria.requirePerpetual) {
          exclude(found.reason);
          continue;
        }
      } else {
        perp = found.perp;
      }
    }

    const firstOpen = input.firstDailyOpenTime[spot.symbol];
    const klines = input.dailyKlines[spot.symbol];
    if (firstOpen === undefined || klines === undefined) {
      exclude('MISSING_DAILY_KLINES');
      continue;
    }
    if (isUnclassifiedStockCandidate(spot.baseAsset, firstOpen, criteria)) {
      exclude('PENDING_CLASSIFICATION');
      continue;
    }
    if (input.asOf - firstOpen < criteria.minHistoryDays * DAY_MS) {
      exclude('INSUFFICIENT_HISTORY');
      continue;
    }
    if (criteria.corporateEvent.lookbackDays > 0) {
      const since = input.asOf - criteria.corporateEvent.lookbackDays * DAY_MS;
      const recent = klines.filter(
        (k) => k.isClosed && k.openTime >= since && k.closeTime < input.asOf,
      );
      if (corporateEventDays(recent, criteria.corporateEvent.maxJump).length > 0) {
        exclude('CORPORATE_EVENT');
        continue;
      }
    }
    const inWindow = klines.filter(
      (k) => k.isClosed && k.openTime >= windowStart && k.closeTime < input.asOf,
    );
    const distinctDays = new Set(inWindow.map((k) => k.openTime)).size;
    if (distinctDays !== criteria.volumeWindowDays || inWindow.length !== distinctDays) {
      exclude('INCOMPLETE_VOLUME_WINDOW');
      continue;
    }
    if (inWindow.some((k) => compareNonNegativeDecimals(k.quoteVolume, '0') === 0)) {
      exclude('ZERO_VOLUME_DAY');
      continue;
    }
    if (looksPegged(inWindow, criteria.pegged)) {
      exclude('PEGGED_PRICE');
      continue;
    }
    const median = medianDecimal(inWindow.map((k) => k.quoteVolume));
    if (compareNonNegativeDecimals(median, criteria.minMedianQuoteVolume) < 0) {
      exclude('LOW_VOLUME');
      continue;
    }
    const medianTrades = medianNumber(inWindow.map((k) => k.trades));
    if (medianTrades < criteria.minMedianTrades) {
      exclude('LOW_TRADES');
      continue;
    }
    candidates.push({ spot, median, medianTrades, firstOpen, perp });
  }

  candidates.sort(
    (a, b) =>
      compareNonNegativeDecimals(b.median, a.median) || a.spot.symbol.localeCompare(b.spot.symbol),
  );

  // Histerese: membros atuais ficam até retainUntilRank; novatos preenchem até targetSize.
  const previous = new Set(input.previousMembers ?? []);
  const chosen = new Set<string>();
  candidates.forEach((c, i) => {
    if (previous.has(c.spot.symbol) && i < criteria.retainUntilRank) chosen.add(c.spot.symbol);
  });
  for (const c of candidates) {
    if (chosen.size >= criteria.targetSize) break;
    chosen.add(c.spot.symbol);
  }
  // Se a histerese passar do alvo (só ocorre se o alvo diminuir), ficam os melhores.
  const selected = candidates
    .map((c, i) => ({ c, eligibleRank: i + 1 }))
    .filter(({ c }) => chosen.has(c.spot.symbol))
    .slice(0, criteria.targetSize);
  const selectedSymbols = new Set(selected.map(({ c }) => c.spot.symbol));

  const members = selected.map<UniverseMember>(({ c, eligibleRank }, index) => ({
    rank: index + 1,
    spotSymbol: c.spot.symbol,
    usdmSymbol: c.perp?.symbol ?? null,
    baseAsset: c.spot.baseAsset,
    medianQuoteVolume: c.median,
    medianTrades: c.medianTrades,
    firstDailyOpenTime: c.firstOpen,
    perpetualOnboardDate: c.perp?.onboardDate ?? null,
    eligibleRank,
    retained: eligibleRank > criteria.targetSize,
  }));
  for (const c of candidates) {
    if (!selectedSymbols.has(c.spot.symbol)) {
      excluded.push({ spotSymbol: c.spot.symbol, reason: 'BELOW_CUTOFF' });
    }
  }

  return {
    asOf: input.asOf,
    criteria,
    method: input.usdmSymbols ? 'SPOT_WITH_PERPETUAL' : 'SPOT_ONLY',
    members,
    excluded,
    eligibleCount: candidates.length,
  };
}

// ---------------------------------------------------------------------------
// Mudanças e travas de sanidade (usadas antes de tornar uma seleção vigente).
// ---------------------------------------------------------------------------

export interface UniverseChanges {
  added: string[];
  removed: { spotSymbol: string; reason: ExclusionReason | 'NOT_LISTED' }[];
  kept: string[];
}

/** Diferença entre o universo vigente e uma nova seleção, com o motivo de cada saída. */
export function diffUniverse(previous: readonly string[], result: UniverseResult): UniverseChanges {
  const now = new Set(result.members.map((m) => m.spotSymbol));
  const before = new Set(previous);
  const reasons = new Map(result.excluded.map((e) => [e.spotSymbol, e.reason]));
  return {
    added: result.members.map((m) => m.spotSymbol).filter((s) => !before.has(s)),
    removed: [...before]
      .filter((s) => !now.has(s))
      .sort()
      .map((s) => ({ spotSymbol: s, reason: reasons.get(s) ?? 'NOT_LISTED' })),
    kept: result.members.map((m) => m.spotSymbol).filter((s) => before.has(s)),
  };
}

export interface UniverseSanityLimits {
  /** Mínimo de elegíveis para aceitar a seleção. */
  minEligible: number;
  /** Fração máxima do universo vigente que pode sair de uma vez (0–1). */
  maxRemovedRatio: number;
}

export const DEFAULT_SANITY_LIMITS: UniverseSanityLimits = {
  minEligible: 30,
  maxRemovedRatio: 0.5,
};

/** Ações tokenizadas: lista menor, mínimo de 5 elegíveis. */
export const DEFAULT_STOCK_SANITY_LIMITS: UniverseSanityLimits = {
  minEligible: 5,
  maxRemovedRatio: 0.5,
};

/**
 * Decide se uma nova seleção pode substituir a vigente. Se não puder, a
 * vigente continua valendo e a tentativa é registrada para revisão.
 */
export function assessUniverseChange(
  previous: readonly string[],
  result: UniverseResult,
  limits: UniverseSanityLimits = DEFAULT_SANITY_LIMITS,
): { ok: boolean; problems: string[]; changes: UniverseChanges } {
  const changes = diffUniverse(previous, result);
  const problems: string[] = [];
  if (result.eligibleCount < limits.minEligible) {
    problems.push(`apenas ${result.eligibleCount} elegíveis (mínimo ${limits.minEligible})`);
  }
  if (previous.length > 0 && changes.removed.length / previous.length > limits.maxRemovedRatio) {
    problems.push(
      `${changes.removed.length} de ${previous.length} moedas sairiam de uma vez (máximo ${Math.round(limits.maxRemovedRatio * 100)}%)`,
    );
  }
  return { ok: problems.length === 0, problems, changes };
}
