import type { Direction } from '@cryptoradar/core';
import { ENGINE_CONFIG } from './config.ts';
import { evaluateTimeframe } from './factors.ts';
import type {
  AnalysisInput,
  AnalysisResult,
  AnalysisStatus,
  FactorResult,
  TimeframeInput,
} from './types.ts';

function timeframeScore(factors: readonly FactorResult[]) {
  let total = 0;
  let available = 0;
  let weighted = 0;
  for (const f of factors) {
    total += f.weight;
    if (f.signal === null) continue;
    available += f.weight;
    weighted += f.weight * f.signal;
  }
  return { score: available === 0 ? null : weighted / available, available, total };
}

function window(tf: TimeframeInput) {
  return {
    first: tf.candles[0]?.openTime ?? null,
    last: tf.candles.at(-1)?.openTime ?? null,
    bars: tf.candles.length,
  };
}

/**
 * Análise de confluência (função pura e determinística). O score mede o
 * ALINHAMENTO das evidências técnicas disponíveis — não é probabilidade.
 */
export function analyze(input: AnalysisInput): AnalysisResult {
  const strategy = ENGINE_CONFIG.strategies[input.strategy];
  if (
    input.principal.interval !== strategy.principal ||
    input.trigger.interval !== strategy.trigger
  ) {
    throw new RangeError(`timeframes não correspondem à estratégia ${input.strategy}`);
  }
  for (const tf of [input.principal, input.trigger]) {
    for (let i = 1; i < tf.candles.length; i++) {
      if (tf.candles[i]!.openTime <= tf.candles[i - 1]!.openTime)
        throw new RangeError('candles fora de ordem');
    }
  }

  const p = evaluateTimeframe(input.principal.interval, input.principal.candles, input.derivatives);
  const t = evaluateTimeframe(input.trigger.interval, input.trigger.candles, input.derivatives);
  const wp = ENGINE_CONFIG.timeframeWeights.principal;
  const wt = ENGINE_CONFIG.timeframeWeights.trigger;
  const sp = timeframeScore(p.factors);
  const st = timeframeScore(t.factors);

  const score = Math.round(100 * (wp * (sp.score ?? 0) + wt * (st.score ?? 0))) || 0; // evita -0
  const coverage = Math.round(
    (100 * (wp * sp.available + wt * st.available)) / (wp * sp.total + wt * st.total),
  );

  const flags = [...p.flags, ...t.flags];
  const stale = [input.principal, input.trigger].filter(
    (tf) => tf.candles.at(-1)?.openTime !== tf.expectedLastOpenTime,
  );
  for (const tf of stale) flags.push(`dados_desatualizados:${tf.interval}`);
  const gaps = [input.principal, input.trigger].filter((tf) => tf.hasOpenGap);
  for (const tf of gaps) flags.push(`lacuna_nos_dados:${tf.interval}`);
  if (!input.derivatives) flags.push('sem_derivativos');

  let status: AnalysisStatus;
  if (stale.length > 0) status = 'STALE';
  else if (coverage < ENGINE_CONFIG.thresholds.minCoverage) status = 'INSUFFICIENT_DATA';
  else if (gaps.length > 0) status = 'PARTIAL';
  else status = 'COMPLETE';

  let direction: Direction | null = null;
  if (status === 'COMPLETE' || status === 'PARTIAL') {
    const th = ENGINE_CONFIG.thresholds.direction;
    direction = score >= th ? 'BULLISH' : score <= -th ? 'BEARISH' : 'NEUTRAL';
  }

  return {
    engineVersion: ENGINE_CONFIG.version,
    strategy: input.strategy,
    horizon: strategy.horizon,
    status,
    direction,
    score,
    coverage,
    factors: [...p.factors, ...t.factors],
    flags: [...new Set(flags)].sort(),
    dataWindow: {
      [input.principal.interval]: window(input.principal),
      [input.trigger.interval]: window(input.trigger),
    },
    context: {
      globalLongShortRatio: input.derivatives?.globalLongShortRatio ?? null,
      topTraderLongShortRatio: input.derivatives?.topTraderLongShortRatio ?? null,
      liquidations24h: input.derivatives?.liquidations24h ?? null,
    },
  };
}
