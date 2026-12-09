import { INTERVAL_MS, type AssetClass, type Direction, type Interval } from '@cryptoradar/core';
import { rsi } from '@cryptoradar/indicators';
import type { CandleTuple, Factor, HistoryItem, RadarItem } from './api.ts';

/**
 * Leituras DERIVADAS dos dados que a API já publica. Nada aqui entra no score,
 * muda o motor ou recalcula a análise: são contagens, conferências e contexto
 * descritivo. Os números do motor continuam sendo a referência.
 */

// ───────────────────────── Ações tokenizadas ─────────────────────────

/**
 * Ações tokenizadas provavelmente são valores mobiliários (Parecer CVM 40/2022).
 * Até haver parecer jurídico, o site mostra só os dados brutos delas: sem
 * direção, sem alinhamento e sem sinal por fator (relatório de inteligência
 * competitiva, seção 9).
 */
export function publishesDirection(assetClass: AssetClass): boolean {
  return assetClass === 'CRYPTO';
}

// ───────────────────────── Regime de mercado ─────────────────────────

export type BreadthLabel =
  | 'Predomínio positivo'
  | 'Predomínio negativo'
  | 'Predomínio neutro'
  | 'Leitura mista'
  | 'Leitura incompleta';

export interface Breadth {
  total: number;
  counts: Record<Direction | 'NONE', number>;
  /** Parte (0–1) de cada direção entre os ativos COM direção publicada. */
  shares: Record<Direction, number>;
  label: BreadthLabel;
  /** Mediana da variação de preço em 24 h (%), entre os que têm cotação. */
  medianChange24h: number | null;
  /** Desvio-padrão dos scores publicados: alto = ativos contando histórias diferentes. */
  scoreDispersion: number | null;
}

/** Regra fixa e pública (documentada na metodologia): 60% numa direção define o regime. */
export const BREADTH_MAJORITY = 0.6;

export function marketBreadth(items: readonly RadarItem[]): Breadth {
  const counts = { BULLISH: 0, BEARISH: 0, NEUTRAL: 0, NONE: 0 };
  for (const i of items) counts[i.direction ?? 'NONE']++;
  const directional = counts.BULLISH + counts.BEARISH + counts.NEUTRAL;
  const share = (n: number) => (directional === 0 ? 0 : n / directional);
  const shares = {
    BULLISH: share(counts.BULLISH),
    BEARISH: share(counts.BEARISH),
    NEUTRAL: share(counts.NEUTRAL),
  };
  let label: BreadthLabel;
  if (directional === 0 || directional < items.length / 2) label = 'Leitura incompleta';
  else if (shares.BULLISH >= BREADTH_MAJORITY) label = 'Predomínio positivo';
  else if (shares.BEARISH >= BREADTH_MAJORITY) label = 'Predomínio negativo';
  else if (shares.NEUTRAL >= BREADTH_MAJORITY) label = 'Predomínio neutro';
  else label = 'Leitura mista';

  const changes = items
    .map((i) => i.price?.change24hPercent)
    .filter((c): c is string => c != null)
    .map(Number);
  const scores = items.filter((i) => i.direction !== null && i.score !== null).map((i) => i.score!);
  return {
    total: items.length,
    counts,
    shares,
    label,
    medianChange24h: changes.length ? quantile(changes, 0.5) : null,
    scoreDispersion: scores.length > 1 ? stdev(scores) : null,
  };
}

// ───────────────────────── Conferência do score ─────────────────────────

export interface TimeframeCheck {
  tf: string;
  /** Soma dos pesos × sinais ÷ soma dos pesos com dado (−1 a +1). */
  score: number | null;
  available: number;
  total: number;
  checks: number;
  withData: number;
}

export interface ScoreCheck {
  principal: TimeframeCheck;
  trigger: TimeframeCheck;
  score: number;
  coverage: number;
}

function timeframeCheck(factors: readonly Factor[], tf: string): TimeframeCheck {
  let total = 0;
  let available = 0;
  let weighted = 0;
  let withData = 0;
  const own = factors.filter((f) => f.tf === tf);
  for (const f of own) {
    total += f.weight;
    if (f.signal === null) continue;
    withData++;
    available += f.weight;
    weighted += f.weight * f.signal;
  }
  return {
    tf,
    score: available === 0 ? null : weighted / available,
    available,
    total,
    checks: own.length,
    withData,
  };
}

/**
 * Refaz a conta publicada na metodologia com os fatores que a API devolve, para
 * o visitante conferir que o score exibido sai exatamente desses valores.
 * NÃO substitui o motor: se a conferência divergir, a tela avisa.
 */
export function reproduceScore(
  factors: readonly Factor[],
  principal: string,
  trigger: string,
  weights: { principal: number; trigger: number },
): ScoreCheck {
  const p = timeframeCheck(factors, principal);
  const t = timeframeCheck(factors, trigger);
  const score =
    Math.round(100 * (weights.principal * (p.score ?? 0) + weights.trigger * (t.score ?? 0))) || 0;
  const denominator = weights.principal * p.total + weights.trigger * t.total;
  const coverage =
    denominator === 0
      ? 0
      : Math.round(
          (100 * (weights.principal * p.available + weights.trigger * t.available)) / denominator,
        );
  return { principal: p, trigger: t, score, coverage };
}

/**
 * Verificações por estratégia (fatores × 2 timeframes), lidas da configuração
 * do motor: derivativos só contam nos timeframes listados. Swing chega a 22;
 * Day e Position, a 20.
 */
export function checksPerStrategy(
  categories: Record<string, { factors: readonly string[] }>,
  derivativesIntervals: readonly string[],
  timeframes: readonly string[],
): number {
  return timeframes.reduce(
    (sum, tf) =>
      sum +
      Object.entries(categories).reduce(
        (n, [id, c]) =>
          n + (id === 'derivatives' && !derivativesIntervals.includes(tf) ? 0 : c.factors.length),
        0,
      ),
    0,
  );
}

// ───────────────────────── Radar de mudanças ─────────────────────────

export interface Change {
  latest: HistoryItem;
  /** Análise imediatamente anterior publicada. */
  previous: HistoryItem | null;
  delta: number | null;
  directionChanged: boolean;
}

const time = (iso: string) => Date.parse(iso);

/** Compara a análise mais recente com a anterior (ou a mais próxima antes de `sinceMs`). */
export function changeOf(items: readonly HistoryItem[], sinceMs?: number): Change | null {
  const sorted = [...items].sort((a, b) => time(b.asOf) - time(a.asOf));
  const latest = sorted[0];
  if (!latest) return null;
  const limit = sinceMs === undefined ? time(latest.asOf) - 1 : time(latest.asOf) - sinceMs;
  const previous = sorted.find((i) => time(i.asOf) <= limit) ?? null;
  const delta =
    previous && latest.score !== null && previous.score !== null
      ? latest.score - previous.score
      : null;
  return {
    latest,
    previous,
    delta,
    directionChanged: previous !== null && previous.direction !== latest.direction,
  };
}

// ───────────────────────── Calibração pública ─────────────────────────

/** Faixas de score usadas na calibração (limiar de direção do motor: ±30). */
export const SCORE_BANDS = [
  { id: 'b5', label: '+60 a +100', min: 60, max: 100 },
  { id: 'b4', label: '+30 a +59', min: 30, max: 59 },
  { id: 'b3', label: '−29 a +29', min: -29, max: 29 },
  { id: 'b2', label: '−59 a −30', min: -59, max: -30 },
  { id: 'b1', label: '−100 a −60', min: -100, max: -60 },
] as const;

/** Barras à frente para cada horizonte (1 dia em 1h, 1 semana em 1d, 4 semanas em 1w). */
export const FORWARD_BARS: Record<string, number> = { '1h': 24, '1d': 7, '1w': 4 };

export interface CalibrationSample {
  symbol: string;
  asOf: string;
  score: number;
  forwardReturn: number;
}

export interface BandStats {
  id: string;
  label: string;
  n: number;
  /** Ativos distintos na amostra. */
  assets: number;
  median: number | null;
  p25: number | null;
  p75: number | null;
  worst: number | null;
  best: number | null;
}

/**
 * Para cada análise publicada com direção: variação do preço de fechamento do
 * timeframe principal entre a análise e `FORWARD_BARS` candles depois. Análises
 * cujo horizonte ainda não terminou ficam como pendentes (não entram).
 */
export function forwardSamples(
  symbol: string,
  history: readonly HistoryItem[],
  candles: readonly CandleTuple[],
  interval: Interval,
): { samples: CalibrationSample[]; pending: number } {
  const bars = FORWARD_BARS[interval];
  const step = INTERVAL_MS[interval];
  const closes = candles.map((c) => ({ closeTime: time(c[0]) + step, close: Number(c[4]) }));
  const samples: CalibrationSample[] = [];
  let pending = 0;
  if (!bars) return { samples, pending };
  for (const h of history) {
    if (h.direction === null || h.score === null) continue;
    const at = time(h.asOf);
    // Último candle FECHADO no momento da análise (o mesmo que o motor via).
    let index = -1;
    for (let i = closes.length - 1; i >= 0; i--) {
      if (closes[i]!.closeTime <= at) {
        index = i;
        break;
      }
    }
    if (index < 0) continue;
    const base = closes[index]!;
    const ahead = closes[index + bars];
    if (!ahead) {
      pending++;
      continue;
    }
    samples.push({
      symbol,
      asOf: h.asOf,
      score: h.score,
      forwardReturn: (ahead.close / base.close - 1) * 100,
    });
  }
  return { samples, pending };
}

/** Amostra mínima por faixa para mostrar estatísticas. */
export const MIN_SAMPLE = 20;

export function bandStats(samples: readonly CalibrationSample[]): BandStats[] {
  return SCORE_BANDS.map((b) => {
    const inBand = samples.filter((s) => s.score >= b.min && s.score <= b.max);
    const r = inBand.map((s) => s.forwardReturn);
    const enough = r.length >= MIN_SAMPLE;
    return {
      id: b.id,
      label: b.label,
      n: r.length,
      assets: new Set(inBand.map((s) => s.symbol)).size,
      median: enough ? quantile(r, 0.5) : null,
      p25: enough ? quantile(r, 0.25) : null,
      p75: enough ? quantile(r, 0.75) : null,
      worst: enough ? Math.min(...r) : null,
      best: enough ? Math.max(...r) : null,
    };
  });
}

// ───────────────────────── Contexto do ativo ─────────────────────────

interface Bar {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export function toBars(candles: readonly CandleTuple[]): Bar[] {
  return candles.map((c) => ({
    openTime: time(c[0]),
    open: Number(c[1]),
    high: Number(c[2]),
    low: Number(c[3]),
    close: Number(c[4]),
    volume: Number(c[5]),
  }));
}

export interface RiskContext {
  /** Candles usados em cada medida. */
  window: number;
  /** Desvio-padrão dos retornos por candle (%). */
  volatility: number | null;
  /** Média do range verdadeiro de 14 candles ÷ fechamento (%). */
  atrPercent: number | null;
  /** Maior queda de um topo até um fundo na janela (%; negativo). */
  maxDrawdown: number | null;
  /** Variação do preço na janela (%). */
  change: number | null;
}

export const RISK_WINDOW = 90;

function returns(closes: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < closes.length; i++) out.push((closes[i]! / closes[i - 1]! - 1) * 100);
  return out;
}

/** Medidas HISTÓRICAS de risco: descrevem o passado, não projetam nada. */
export function riskContext(bars: readonly Bar[], window = RISK_WINDOW): RiskContext {
  const slice = bars.slice(-window - 1);
  const closes = slice.map((b) => b.close);
  if (closes.length < 15) {
    return { window, volatility: null, atrPercent: null, maxDrawdown: null, change: null };
  }
  let peak = closes[0]!;
  let maxDrawdown = 0;
  for (const c of closes) {
    peak = Math.max(peak, c);
    maxDrawdown = Math.min(maxDrawdown, (c / peak - 1) * 100);
  }
  // ATR simples de 14 (média do range verdadeiro), só para contexto.
  const tr = slice.slice(-14).map((b, i, arr) => {
    const prev = i === 0 ? (slice[slice.length - 15]?.close ?? b.open) : arr[i - 1]!.close;
    return Math.max(b.high - b.low, Math.abs(b.high - prev), Math.abs(b.low - prev));
  });
  const last = closes.at(-1)!;
  return {
    window: closes.length - 1,
    volatility: stdev(returns(closes)),
    atrPercent: (tr.reduce((a, b) => a + b, 0) / tr.length / last) * 100,
    maxDrawdown,
    change: (last / closes[0]! - 1) * 100,
  };
}

export interface RelativeContext {
  window: number;
  /** Variação do ativo menos a do BTC na janela (pontos percentuais). */
  relativeChange: number;
  /** Sensibilidade histórica aos movimentos do BTC (covariância ÷ variância do BTC). */
  beta: number | null;
}

/** Força relativa e beta contra o BTC, com candles alinhados pelo horário de abertura. */
export function relativeToBtc(
  bars: readonly Bar[],
  btc: readonly Bar[],
  window = RISK_WINDOW,
): RelativeContext | null {
  const btcByTime = new Map(btc.map((b) => [b.openTime, b.close]));
  const pairs = bars
    .filter((b) => btcByTime.has(b.openTime))
    .map((b) => [b.close, btcByTime.get(b.openTime)!] as const)
    .slice(-window - 1);
  if (pairs.length < 15) return null;
  const ra = returns(pairs.map((p) => p[0]));
  const rb = returns(pairs.map((p) => p[1]));
  const mb = mean(rb);
  const ma = mean(ra);
  let cov = 0;
  let varB = 0;
  for (let i = 0; i < ra.length; i++) {
    cov += (ra[i]! - ma) * (rb[i]! - mb);
    varB += (rb[i]! - mb) ** 2;
  }
  const first = pairs[0]!;
  const last = pairs.at(-1)!;
  return {
    window: pairs.length - 1,
    relativeChange: (last[0] / first[0] - 1) * 100 - (last[1] / first[1] - 1) * 100,
    beta: varB === 0 ? null : cov / varB,
  };
}

export interface VolumeContext {
  /** Volume do último candle ÷ mediana dos 20 anteriores. */
  ratio: number;
  label: 'Volume bem acima do usual' | 'Volume bem abaixo do usual' | 'Volume dentro do usual';
}

/** Volume anormal: comparação com a MEDIANA (robusta a picos isolados). */
export function volumeContext(bars: readonly Bar[], period = 20): VolumeContext | null {
  if (bars.length < period + 1) return null;
  const lastVolume = bars.at(-1)!.volume;
  const base = quantile(
    bars.slice(-period - 1, -1).map((b) => b.volume),
    0.5,
  );
  if (!base) return null;
  const ratio = lastVolume / base;
  return {
    ratio,
    label:
      ratio >= 2
        ? 'Volume bem acima do usual'
        : ratio <= 0.5
          ? 'Volume bem abaixo do usual'
          : 'Volume dentro do usual',
  };
}

export interface DivergenceContext {
  kind: 'topos' | 'fundos';
  /** Descrição neutra do que os dados mostram. */
  text: string;
}

function pivots(values: readonly number[], k: number, high: boolean): number[] {
  const out: number[] = [];
  for (let i = k; i < values.length - k; i++) {
    const v = values[i]!;
    let ok = true;
    for (let j = i - k; j <= i + k && ok; j++) {
      if (j !== i) ok = high ? v > values[j]! : v < values[j]!;
    }
    if (ok) out.push(i);
  }
  return out;
}

/**
 * Divergência entre preço e RSI 14 nos dois últimos topos/fundos confirmados
 * (3 candles de cada lado, últimos 60 candles). É descrição, não sinal.
 */
export function rsiDivergences(bars: readonly Bar[], lookback = 60, k = 3): DivergenceContext[] {
  const closes = bars.map((b) => b.close);
  const r = rsi(closes, 14);
  const start = Math.max(0, closes.length - lookback);
  const out: DivergenceContext[] = [];
  for (const high of [true, false]) {
    const idx = pivots(closes, k, high)
      .filter((i) => i >= start && r[i] !== null)
      .slice(-2);
    if (idx.length < 2) continue;
    const [a, b] = idx as [number, number];
    const pa = closes[a]!;
    const pb = closes[b]!;
    const ra = r[a]!;
    const rb = r[b]!;
    if (high && pb > pa && rb < ra) {
      out.push({ kind: 'topos', text: 'Preço fez topo mais alto e o RSI, topo mais baixo.' });
    } else if (!high && pb < pa && rb > ra) {
      out.push({ kind: 'fundos', text: 'Preço fez fundo mais baixo e o RSI, fundo mais alto.' });
    }
  }
  return out;
}

export type LevelPosition =
  | 'fechou acima da resistência'
  | 'fechou abaixo do suporte'
  | 'acima da resistência'
  | 'abaixo do suporte'
  | 'entre suporte e resistência'
  | 'sem níveis';

/** Posição do último fechamento em relação aos níveis que o motor usou. */
export function levelPosition(
  bars: readonly Bar[],
  support: number | null,
  resistance: number | null,
): LevelPosition {
  const last = bars.at(-1)?.close;
  const prev = bars.at(-2)?.close;
  if (last === undefined || (support === null && resistance === null)) return 'sem níveis';
  if (resistance !== null && last > resistance) {
    return prev !== undefined && prev <= resistance
      ? 'fechou acima da resistência'
      : 'acima da resistência';
  }
  if (support !== null && last < support) {
    return prev !== undefined && prev >= support ? 'fechou abaixo do suporte' : 'abaixo do suporte';
  }
  return 'entre suporte e resistência';
}

export interface FlowContext {
  window: number;
  obvRising: boolean;
  priceRising: boolean;
  /** OBV e preço na mesma direção (fluxo confirma) ou não. */
  agrees: boolean;
}

/** OBV (saldo de volume) na janela comparado com a variação do preço. */
export function flowContext(bars: readonly Bar[], window = 20): FlowContext | null {
  if (bars.length < window + 1) return null;
  const slice = bars.slice(-window - 1);
  let obv = 0;
  for (let i = 1; i < slice.length; i++) {
    const c = slice[i]!.close;
    const p = slice[i - 1]!.close;
    obv += c > p ? slice[i]!.volume : c < p ? -slice[i]!.volume : 0;
  }
  const obvRising = obv > 0;
  const priceRising = slice.at(-1)!.close > slice[0]!.close;
  return { window, obvRising, priceRising, agrees: obvRising === priceRising };
}

// ───────────────────────── Estatística básica ─────────────────────────

export function mean(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0) / (values.length || 1);
}

export function stdev(values: readonly number[]): number {
  const m = mean(values);
  return Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, values.length - 1));
}

/** Quantil com interpolação linear (q entre 0 e 1). */
export function quantile(values: readonly number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return NaN;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}
