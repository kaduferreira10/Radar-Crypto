import { compareNonNegativeDecimals } from '../decimal.ts';
import type { Kline } from '../kline.ts';
import type { SpotSymbol } from '../rest/spot.ts';
import type { UsdmSymbol } from '../rest/usdm.ts';

/**
 * Seleção do universo de moedas acompanhadas. Função pura e determinística:
 * mesma entrada → mesma saída. Cada exclusão traz o motivo, para que a
 * escolha seja auditável e reproduzível.
 */

/**
 * Lista padrão de ativos base excluídos (editável). Não são "criptomoedas
 * direcionais": stablecoins e moedas fiduciárias/tokens lastreados em ouro.
 */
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

export interface UniverseCriteria {
  quoteAsset: string;
  targetSize: number;
  /** Janela (dias) do volume mediano. */
  volumeWindowDays: number;
  /** Histórico mínimo (dias) no Spot, contado a partir do primeiro candle diário. */
  minHistoryDays: number;
  /** Histórico mínimo (dias) do perpétuo, contado a partir de onboardDate. */
  minPerpetualAgeDays: number;
  /** Volume mediano diário mínimo, em ativo de cotação (string decimal). */
  minMedianQuoteVolume: string;
  excludedBaseAssets: readonly string[];
  /**
   * Associações explícitas Spot → perpétuo quando os símbolos diferem
   * (ex.: contratos com multiplicador). Vazio por padrão: só associamos
   * símbolos idênticos, sem adivinhar.
   */
  perpetualAliases: Readonly<Record<string, string>>;
}

export const DEFAULT_UNIVERSE_CRITERIA: UniverseCriteria = {
  quoteAsset: 'USDT',
  targetSize: 50,
  volumeWindowDays: 30,
  minHistoryDays: 365,
  minPerpetualAgeDays: 90,
  minMedianQuoteVolume: '0',
  excludedBaseAssets: DEFAULT_EXCLUDED_BASE_ASSETS,
  perpetualAliases: {},
};

export type ExclusionReason =
  | 'SPOT_NOT_TRADING'
  | 'EXCLUDED_BASE_ASSET'
  | 'NO_PERPETUAL'
  | 'PERPETUAL_NOT_TRADING'
  | 'PERPETUAL_TOO_NEW'
  | 'MISSING_DAILY_KLINES'
  | 'INCOMPLETE_VOLUME_WINDOW'
  | 'INSUFFICIENT_HISTORY'
  | 'LOW_VOLUME'
  | 'BELOW_CUTOFF';

export interface UniverseInput {
  /** Instante de referência (epoch ms) — normalmente o início do dia UTC atual. */
  asOf: number;
  spotSymbols: readonly SpotSymbol[];
  usdmSymbols: readonly UsdmSymbol[];
  /** Candles diários Spot (fechados) cobrindo a janela de volume, por símbolo. */
  dailyKlines: Readonly<Record<string, readonly Kline[]>>;
  /** openTime do primeiro candle diário Spot existente, por símbolo. */
  firstDailyOpenTime: Readonly<Record<string, number>>;
}

export interface UniverseMember {
  rank: number;
  spotSymbol: string;
  usdmSymbol: string;
  baseAsset: string;
  medianQuoteVolume: string;
  firstDailyOpenTime: number;
  perpetualOnboardDate: number;
}

export interface UniverseExclusion {
  spotSymbol: string;
  reason: ExclusionReason;
}

export interface UniverseResult {
  asOf: number;
  criteria: UniverseCriteria;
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

interface Candidate {
  spot: SpotSymbol;
  perp: UsdmSymbol;
  median: string;
  firstOpen: number;
}

export function selectUniverse(
  input: UniverseInput,
  criteria: UniverseCriteria = DEFAULT_UNIVERSE_CRITERIA,
): UniverseResult {
  if (!Number.isInteger(criteria.targetSize) || criteria.targetSize < 1) {
    throw new RangeError('targetSize deve ser inteiro positivo');
  }
  const excludedAssets = new Set(criteria.excludedBaseAssets.map((a) => a.toUpperCase()));
  const perps = new Map(input.usdmSymbols.map((s) => [s.symbol, s]));
  const excluded: UniverseExclusion[] = [];
  const candidates: Candidate[] = [];
  const windowStart = input.asOf - criteria.volumeWindowDays * DAY_MS;

  const spotSorted = [...input.spotSymbols].sort((a, b) => a.symbol.localeCompare(b.symbol));
  for (const spot of spotSorted) {
    const exclude = (reason: ExclusionReason) => excluded.push({ spotSymbol: spot.symbol, reason });

    if (spot.quoteAsset !== criteria.quoteAsset) continue; // fora do escopo: não listado
    if (spot.status !== 'TRADING' || !spot.isSpotTradingAllowed) {
      exclude('SPOT_NOT_TRADING');
      continue;
    }
    if (excludedAssets.has(spot.baseAsset.toUpperCase())) {
      exclude('EXCLUDED_BASE_ASSET');
      continue;
    }
    const perpSymbol = criteria.perpetualAliases[spot.symbol] ?? spot.symbol;
    const perp = perps.get(perpSymbol);
    if (!perp || perp.contractType !== 'PERPETUAL' || perp.quoteAsset !== criteria.quoteAsset) {
      exclude('NO_PERPETUAL');
      continue;
    }
    if (perp.status !== 'TRADING') {
      exclude('PERPETUAL_NOT_TRADING');
      continue;
    }
    if (input.asOf - perp.onboardDate < criteria.minPerpetualAgeDays * DAY_MS) {
      exclude('PERPETUAL_TOO_NEW');
      continue;
    }
    const firstOpen = input.firstDailyOpenTime[spot.symbol];
    const klines = input.dailyKlines[spot.symbol];
    if (firstOpen === undefined || klines === undefined) {
      exclude('MISSING_DAILY_KLINES');
      continue;
    }
    if (input.asOf - firstOpen < criteria.minHistoryDays * DAY_MS) {
      exclude('INSUFFICIENT_HISTORY');
      continue;
    }
    const inWindow = klines.filter(
      (k) => k.isClosed && k.openTime >= windowStart && k.closeTime < input.asOf,
    );
    const distinctDays = new Set(inWindow.map((k) => k.openTime)).size;
    if (distinctDays !== criteria.volumeWindowDays || inWindow.length !== distinctDays) {
      exclude('INCOMPLETE_VOLUME_WINDOW');
      continue;
    }
    const median = medianDecimal(inWindow.map((k) => k.quoteVolume));
    if (compareNonNegativeDecimals(median, criteria.minMedianQuoteVolume) < 0) {
      exclude('LOW_VOLUME');
      continue;
    }
    candidates.push({ spot, perp, median, firstOpen });
  }

  candidates.sort(
    (a, b) =>
      compareNonNegativeDecimals(b.median, a.median) || a.spot.symbol.localeCompare(b.spot.symbol),
  );

  const members = candidates.slice(0, criteria.targetSize).map<UniverseMember>((c, index) => ({
    rank: index + 1,
    spotSymbol: c.spot.symbol,
    usdmSymbol: c.perp.symbol,
    baseAsset: c.spot.baseAsset,
    medianQuoteVolume: c.median,
    firstDailyOpenTime: c.firstOpen,
    perpetualOnboardDate: c.perp.onboardDate,
  }));
  for (const c of candidates.slice(criteria.targetSize)) {
    excluded.push({ spotSymbol: c.spot.symbol, reason: 'BELOW_CUTOFF' });
  }

  return { asOf: input.asOf, criteria, members, excluded, eligibleCount: candidates.length };
}
