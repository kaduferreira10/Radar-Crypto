import { INTERVAL_MS, type Interval, type Strategy } from '@cryptoradar/core';
import type { Prisma, PrismaClient } from '@cryptoradar/db';
import {
  analyze,
  configHash,
  ENGINE_CONFIG,
  type AnalysisResult,
  type TimeframeInput,
} from '@cryptoradar/engine';
import { alignDown, lastClosedOpenTime, toDbInterval } from '@cryptoradar/ingestion';
import { hasOpenCandleGap, loadCandles, loadDerivatives } from './inputs.ts';

/** Cadência de análise por estratégia (E6, proposta 0002). */
export const ANALYSIS_CADENCE: Record<Strategy, Interval> = {
  DAY_TRADE: '1h',
  SWING_TRADE: '4h',
  POSITION_TRADE: '1d',
};

/** Espera após o fechamento para o candle chegar (WebSocket/REST) antes de analisar. */
export const ANALYSIS_GRACE_MS = 2 * 60_000;

export class EngineConfigMismatchError extends Error {
  override name = 'EngineConfigMismatchError';
}

/**
 * Registra a configuração da versão atual do motor. Se a mesma versão já
 * existir com outra configuração, recusa: mudar parâmetros exige versão nova.
 */
export async function ensureEngineConfig(db: PrismaClient): Promise<string> {
  const hash = configHash();
  const existing = await db.engineConfig.findUnique({ where: { version: ENGINE_CONFIG.version } });
  if (existing) {
    if (existing.configHash !== hash) {
      throw new EngineConfigMismatchError(
        `engine ${ENGINE_CONFIG.version} já registrado com outra configuração`,
      );
    }
    return ENGINE_CONFIG.version;
  }
  await db.engineConfig.create({
    data: {
      version: ENGINE_CONFIG.version,
      configHash: hash,
      config: JSON.parse(JSON.stringify(ENGINE_CONFIG)),
    },
  });
  return ENGINE_CONFIG.version;
}

export interface AnalysisAsset {
  spotInstrumentId: number;
  usdmInstrumentId: number | null;
  symbol: string;
}

/** openTime do último candle de cadência fechado há pelo menos ANALYSIS_GRACE_MS em `now`. */
export function dueTriggerOpenTime(strategy: Strategy, now: number): number {
  const interval = ANALYSIS_CADENCE[strategy];
  return alignDown(now - ANALYSIS_GRACE_MS, interval) - INTERVAL_MS[interval];
}

/** Já existe ciclo concluído (SUCCEEDED/PARTIAL) para este gatilho e versão? */
export async function cycleDone(
  db: PrismaClient,
  strategy: Strategy,
  triggerOpenTime: number,
): Promise<boolean> {
  const run = await db.analysisRun.findFirst({
    where: {
      strategy,
      engineVersion: ENGINE_CONFIG.version,
      triggerOpenTime: new Date(triggerOpenTime),
      status: { in: ['SUCCEEDED', 'PARTIAL'] },
    },
    select: { id: true },
  });
  return run !== null;
}

/**
 * Ativos ainda sem análise para este gatilho e versão do motor (qualquer status,
 * inclusive FAILED, conta como feito). Permite analisar na hora uma moeda que
 * entrou no universo depois que o ciclo do gatilho já rodou.
 */
export async function assetsWithoutAnalysis(
  db: PrismaClient,
  strategy: Strategy,
  triggerOpenTime: number,
  assets: readonly AnalysisAsset[],
): Promise<AnalysisAsset[]> {
  if (assets.length === 0) return [];
  const asOf = triggerOpenTime + INTERVAL_MS[ANALYSIS_CADENCE[strategy]];
  const done = await db.analysis.findMany({
    where: {
      strategy,
      engineVersion: ENGINE_CONFIG.version,
      asOf: new Date(asOf),
      spotInstrumentId: { in: assets.map((a) => a.spotInstrumentId) },
    },
    select: { spotInstrumentId: true },
  });
  const analyzed = new Set(done.map((d) => d.spotInstrumentId));
  return assets.filter((a) => !analyzed.has(a.spotInstrumentId));
}

async function timeframeInput(
  db: PrismaClient,
  asset: AnalysisAsset,
  interval: Interval,
  asOf: number,
): Promise<TimeframeInput> {
  // Último candle FECHADO desse timeframe no instante asOf (asOf pode não estar
  // alinhado ao timeframe: ex. gatilho de 4h às 16:00 → último 1d é o de 00:00 de ontem).
  const expectedLastOpenTime = lastClosedOpenTime(asOf, interval);
  const candles = await loadCandles(
    db,
    asset.spotInstrumentId,
    interval,
    expectedLastOpenTime,
    ENGINE_CONFIG.candlesPerTimeframe,
  );
  const first = candles[0]?.openTime;
  return {
    interval,
    candles,
    expectedLastOpenTime,
    hasOpenGap:
      first === undefined
        ? false
        : await hasOpenCandleGap(db, asset.spotInstrumentId, interval, first, expectedLastOpenTime),
  };
}

export async function analyzeAsset(
  db: PrismaClient,
  strategy: Strategy,
  asset: AnalysisAsset,
  asOf: number,
): Promise<AnalysisResult> {
  const s = ENGINE_CONFIG.strategies[strategy];
  const [principal, trigger, derivatives] = await Promise.all([
    timeframeInput(db, asset, s.principal, asOf),
    timeframeInput(db, asset, s.trigger, asOf),
    asset.usdmInstrumentId === null
      ? Promise.resolve(null)
      : loadDerivatives(db, {
          usdmInstrumentId: asset.usdmInstrumentId,
          spotInstrumentId: asset.spotInstrumentId,
          asOf,
        }),
  ]);
  return analyze({ strategy, principal, trigger, derivatives });
}

export interface CycleResult {
  runId: bigint;
  total: number;
  withDirection: number;
  withoutDirection: number;
  failed: number;
}

const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;

/**
 * Executa um ciclo: analisa cada ativo no fechamento do candle gatilho e grava
 * tudo (inclusive falhas) em `analysis`, com o resumo em `analysis_run`.
 * Idempotente: análises já gravadas para o mesmo gatilho e versão são mantidas.
 */
export async function runAnalysisCycle(
  db: PrismaClient,
  options: {
    strategy: Strategy;
    triggerOpenTime: number;
    assets: readonly AnalysisAsset[];
    onAssetError?: (symbol: string, error: unknown) => void;
    /** Injetável para testes; padrão: analyzeAsset. */
    analyzer?: typeof analyzeAsset;
  },
): Promise<CycleResult> {
  const { strategy, triggerOpenTime } = options;
  const cadence = ANALYSIS_CADENCE[strategy];
  const asOf = triggerOpenTime + INTERVAL_MS[cadence];
  const horizon = ENGINE_CONFIG.strategies[strategy].horizon;
  const run = await db.analysisRun.create({
    data: {
      engineVersion: ENGINE_CONFIG.version,
      strategy,
      triggerInterval: toDbInterval(cadence),
      triggerOpenTime: new Date(triggerOpenTime),
      assetsTotal: options.assets.length,
    },
    select: { id: true },
  });
  const result: CycleResult = {
    runId: run.id,
    total: options.assets.length,
    withDirection: 0,
    withoutDirection: 0,
    failed: 0,
  };
  try {
    for (const asset of options.assets) {
      const base = {
        runId: run.id,
        spotInstrumentId: asset.spotInstrumentId,
        usdmInstrumentId: asset.usdmInstrumentId,
        strategy,
        horizon,
        asOf: new Date(asOf),
        engineVersion: ENGINE_CONFIG.version,
      };
      let data: Prisma.AnalysisCreateManyInput;
      try {
        const r = await (options.analyzer ?? analyzeAsset)(db, strategy, asset, asOf);
        data = {
          ...base,
          status: r.status,
          direction: r.direction,
          score: r.score,
          coverage: r.coverage,
          factors: json(r.factors),
          dataWindow: json(r.dataWindow),
          context: json(r.context),
          flags: r.flags,
        };
        if (r.direction) result.withDirection++;
        else result.withoutDirection++;
      } catch (error) {
        options.onAssetError?.(asset.symbol, error);
        data = {
          ...base,
          status: 'FAILED',
          flags: [],
          errorCode: (error instanceof Error ? error.name : 'UnknownError').slice(0, 80),
        };
        result.failed++;
      }
      await db.analysis.createMany({ data: [data], skipDuplicates: true });
    }
    await db.analysisRun.update({
      where: { id: run.id },
      data: {
        status: result.failed > 0 ? 'PARTIAL' : 'SUCCEEDED',
        finishedAt: new Date(),
        withDirection: result.withDirection,
        withoutDirection: result.withoutDirection,
        failed: result.failed,
      },
    });
    return result;
  } catch (error) {
    await db.analysisRun.update({
      where: { id: run.id },
      data: {
        status: 'FAILED',
        finishedAt: new Date(),
        errorCode: (error instanceof Error ? error.name : 'UnknownError').slice(0, 80),
      },
    });
    throw error;
  }
}
