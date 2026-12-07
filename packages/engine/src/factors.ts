import { bollinger, computeSnapshot, type IndicatorSnapshot } from '@cryptoradar/indicators';
import type { Interval } from '@cryptoradar/core';
import { ENGINE_CONFIG, type FactorId } from './config.ts';
import type { DerivativesInput, EngineCandle, FactorResult, Signal } from './types.ts';

const T = ENGINE_CONFIG.thresholds;

/** Arredonda para 10 algarismos significativos (registro compacto e estável). */
export function sig(value: number | null | undefined): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  return Number(value.toPrecision(10));
}

function weightOf(id: FactorId): number {
  for (const category of Object.values(ENGINE_CONFIG.categories)) {
    if ((category.factors as readonly string[]).includes(id))
      return category.weight / category.factors.length;
  }
  throw new Error(`fator desconhecido: ${id}`);
}

const cmp = (a: number, b: number): Signal => (a > b ? 1 : a < b ? -1 : 0);

export interface TimeframeEvaluation {
  factors: FactorResult[];
  flags: string[];
  snapshot: IndicatorSnapshot | null;
}

/** Avalia os fatores técnicos (e, se aplicável, os de derivativos) de um timeframe. */
export function evaluateTimeframe(
  tf: Interval,
  candles: readonly EngineCandle[],
  derivatives: DerivativesInput | null,
): TimeframeEvaluation {
  const flags: string[] = [];
  const factors: FactorResult[] = [];
  const add = (id: FactorId, signal: Signal | null, values: Record<string, number | null>) =>
    factors.push({
      id,
      tf,
      signal,
      weight: weightOf(id),
      values: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, sig(v)])),
    });

  const s = candles.length > 0 ? computeSnapshot(candles) : null;
  const close = s?.close ?? null;
  const e9 = s?.ema[9] ?? null;
  const e21 = s?.ema[21] ?? null;
  const e50 = s?.ema[50] ?? null;
  const e200 = s?.ema[200] ?? null;
  const s50 = s?.sma[50] ?? null;
  const s200 = s?.sma[200] ?? null;

  // Tendência
  add(
    'trend_stack',
    close === null || e21 === null || e50 === null
      ? null
      : close > e21 && e21 > e50
        ? 1
        : close < e21 && e21 < e50
          ? -1
          : 0,
    { close, ema21: e21, ema50: e50 },
  );
  add(
    'trend_long',
    close === null || e200 === null || s200 === null
      ? null
      : close > e200 && close > s200
        ? 1
        : close < e200 && close < s200
          ? -1
          : 0,
    { close, ema200: e200, sma200: s200 },
  );
  add('trend_cross', s50 === null || s200 === null ? null : cmp(s50, s200), {
    sma50: s50,
    sma200: s200,
  });
  add('trend_short', e9 === null || e21 === null ? null : cmp(e9, e21), { ema9: e9, ema21: e21 });

  // Momento
  const rsi = s?.rsi ?? null;
  let rsiSignal: Signal | null = null;
  if (rsi !== null) {
    if (rsi >= T.rsi.overbought) flags.push(`sobrecomprado:${tf}`);
    if (rsi <= T.rsi.oversold) flags.push(`sobrevendido:${tf}`);
    rsiSignal =
      rsi >= T.rsi.bullishFrom && rsi < T.rsi.overbought
        ? 1
        : rsi > T.rsi.oversold && rsi <= T.rsi.bearishTo
          ? -1
          : 0;
  }
  add('rsi_zone', rsiSignal, { rsi });

  const hist = s?.macd?.histogram ?? null;
  const prev = s?.macdPrevHistogram ?? null;
  let macdSignal: Signal | null = null;
  if (hist !== null && prev !== null) {
    if (hist > 0) macdSignal = hist > prev ? 1 : 0.5;
    else if (hist < 0) macdSignal = hist < prev ? -1 : -0.5;
    else macdSignal = 0;
  }
  add('macd_hist', macdSignal, { histogram: hist, previousHistogram: prev });

  // Volatilidade
  const pb = s?.bollinger?.percentB ?? null;
  let bbSignal: Signal | null = null;
  if (pb !== null) {
    if (pb > 1 || pb < 0) {
      bbSignal = 0;
      flags.push(`fora_das_bandas:${tf}`);
    } else bbSignal = pb >= 0.5 ? 0.5 : -0.5;
  }
  add('bb_position', bbSignal, { percentB: pb });
  if (isCompressed(candles)) flags.push(`compressao:${tf}`);

  // Volume
  const rv = s?.relativeVolume ?? null;
  const lastCandle = candles.at(-1);
  add(
    'volume_confirm',
    rv === null || !lastCandle
      ? null
      : rv >= T.relativeVolume
        ? cmp(lastCandle.close, lastCandle.open)
        : 0,
    { relativeVolume: rv },
  );

  // Níveis
  const support = s?.levels?.supports[0]?.price ?? null;
  const resistance = s?.levels?.resistances[0]?.price ?? null;
  let roomSignal: Signal | null = null;
  let ratio: number | null = null;
  if (close !== null && support !== null && resistance !== null) {
    ratio = (resistance - close) / (close - support);
    roomSignal = ratio >= T.levelRoom.bullish ? 1 : ratio <= T.levelRoom.bearish ? -1 : 0;
  }
  add('level_room', roomSignal, { support, resistance, ratio });

  // Derivativos (peso extra), só em alguns timeframes.
  if ((ENGINE_CONFIG.derivativesIntervals as readonly Interval[]).includes(tf)) {
    const d = derivatives;
    let oiChange: number | null = null;
    let oiSignal: Signal | null = null;
    if (
      d &&
      d.openInterestNow !== null &&
      d.openInterest24hAgo !== null &&
      d.openInterest24hAgo > 0
    ) {
      oiChange = d.openInterestNow / d.openInterest24hAgo - 1;
      // O sinal exige também a variação do preço; sem ela o fator fica indisponível.
      if (d.priceChange24h !== null)
        oiSignal = oiChange >= T.oiChange24h ? cmp(d.priceChange24h, 0) : 0;
    }
    add('oi_price', oiSignal, { oiChange24h: oiChange, priceChange24h: d?.priceChange24h ?? null });

    const rates = d?.fundingRates.slice(-T.funding.samples) ?? [];
    let mean: number | null = null;
    let fundingSignal: Signal | null = null;
    if (rates.length === T.funding.samples) {
      mean = rates.reduce((a, b) => a + b, 0) / rates.length;
      fundingSignal = mean > T.funding.crowdedLong ? -0.5 : mean < T.funding.crowdedShort ? 0.5 : 0;
      if (fundingSignal !== 0) flags.push(fundingSignal < 0 ? 'funding_alto' : 'funding_negativo');
    }
    add('funding_extreme', fundingSignal, { fundingMean: mean });
  }

  return { factors, flags, snapshot: s };
}

/** Largura das bandas no menor quintil das últimas N leituras (só contexto). */
function isCompressed(candles: readonly EngineCandle[]): boolean {
  const { lookback, quantile } = T.compression;
  const p = ENGINE_CONFIG.indicators.bollinger;
  const widths = bollinger(
    candles.map((c) => c.close),
    p.period,
    p.multiplier,
  )
    .slice(-lookback)
    .map((b) => b?.bandwidth ?? null);
  if (widths.length < lookback || widths.some((w) => w === null)) return false;
  const sorted = [...(widths as number[])].sort((a, b) => a - b);
  const cut = sorted[Math.floor(quantile * (sorted.length - 1))]!;
  return widths.at(-1)! <= cut;
}
