import type { AssetClass, Interval, Strategy } from '@cryptoradar/core';
import { Prisma, type PrismaClient } from '@cryptoradar/db';

/**
 * Consultas da API pública (somente leitura). SQL fixo e parametrizado, escrito
 * para usar os índices: (strategy, as_of DESC) e (spot_instrument_id, strategy,
 * as_of DESC) em analysis, e a PK (instrument_id, interval, open_time) em candle.
 * Valores decimais saem como TEXTO para não perder precisão (trim_scale remove só
 * zeros à direita; o valor é exatamente o mesmo).
 */

export interface RadarRow {
  instrument_id: number;
  symbol: string;
  base_asset: string;
  as_of: Date;
  status: string;
  direction: string | null;
  score: number | null;
  coverage: number | null;
  flags: string[] | null;
  /** PRICE_FILTER.tickSize como texto exato (null se ainda não sincronizado). */
  tick_size: string | null;
}

/** Análise mais recente de cada ativo da classe na estratégia, para a versão do motor. */
export function latestAnalyses(
  db: PrismaClient,
  strategy: Strategy,
  engineVersion: string,
  assetClass: AssetClass,
) {
  return db.$queryRaw<RadarRow[]>`
    SELECT DISTINCT ON (a."spot_instrument_id")
      a."spot_instrument_id" AS instrument_id, i."symbol", i."base_asset", a."as_of",
      a."status"::text AS status, a."direction"::text AS direction, a."score", a."coverage", a."flags",
      trim_scale(i."tick_size")::text AS tick_size
    FROM "cryptoradar"."analysis" a
    JOIN "cryptoradar"."instrument" i ON i."id" = a."spot_instrument_id"
    WHERE a."strategy" = ${strategy}::"cryptoradar"."Strategy" AND a."engine_version" = ${engineVersion}
      AND i."asset_class" = ${assetClass}::"cryptoradar"."AssetClass"
      -- Só quem está numa seleção vigente: quem saiu da lista não fica no radar
      -- com a última análise antiga. Sem nenhuma seleção (símbolos fixos), lista todos.
      AND (
        NOT EXISTS (SELECT 1 FROM "cryptoradar"."universe_snapshot" s WHERE s."is_active")
        OR EXISTS (
          SELECT 1 FROM "cryptoradar"."universe_member" m
          JOIN "cryptoradar"."universe_snapshot" s ON s."id" = m."snapshot_id"
          WHERE s."is_active" AND m."spot_instrument_id" = i."id"
        )
      )
    ORDER BY a."spot_instrument_id", a."as_of" DESC`;
}

export interface PriceRow {
  instrument_id: number;
  open_time: Date;
  close: string;
  /** Variação percentual em 24 h, calculada em NUMERIC e arredondada a 2 casas. */
  change_24h_percent: string | null;
}

/** Último fechamento de 15m e o de 24 h antes, por instrumento. */
export function latestPrices(db: PrismaClient, instrumentIds: readonly number[]) {
  if (instrumentIds.length === 0) return Promise.resolve([] as PriceRow[]);
  return db.$queryRaw<PriceRow[]>`
    SELECT ids.id AS instrument_id, last."open_time", trim_scale(last."close")::text AS close,
      CASE WHEN prev."close" > 0 THEN round((last."close" / prev."close" - 1) * 100, 2)::text END AS change_24h_percent
    FROM unnest(${[...instrumentIds]}::int[]) AS ids(id)
    CROSS JOIN LATERAL (
      SELECT "open_time", "close" FROM "cryptoradar"."candle"
      WHERE "instrument_id" = ids.id AND "interval" = '15m'
      ORDER BY "open_time" DESC LIMIT 1) last
    LEFT JOIN LATERAL (
      SELECT "close" FROM "cryptoradar"."candle"
      WHERE "instrument_id" = ids.id AND "interval" = '15m' AND "open_time" <= last."open_time" - interval '24 hours'
      ORDER BY "open_time" DESC LIMIT 1) prev ON true`;
}

/**
 * Ativo público: instrumento SPOT com ao menos uma análise da versão atual.
 * Isso limita a superfície pública ao que o radar efetivamente cobre.
 */
export async function findPublicAsset(db: PrismaClient, symbol: string, engineVersion: string) {
  const instrument = await db.instrument.findUnique({
    where: { market_symbol: { market: 'SPOT', symbol } },
    select: {
      id: true,
      symbol: true,
      baseAsset: true,
      quoteAsset: true,
      tickSize: true,
      assetClass: true,
    },
  });
  if (!instrument) return null;
  const any = await db.analysis.findFirst({
    where: { spotInstrumentId: instrument.id, engineVersion },
    select: { id: true },
  });
  return any ? instrument : null;
}

export function latestAnalysisDetail(
  db: PrismaClient,
  instrumentId: number,
  strategy: Strategy,
  engineVersion: string,
) {
  return db.analysis.findFirst({
    where: { spotInstrumentId: instrumentId, strategy, engineVersion },
    orderBy: { asOf: 'desc' },
    select: {
      asOf: true,
      status: true,
      direction: true,
      score: true,
      coverage: true,
      factors: true,
      dataWindow: true,
      context: true,
      flags: true,
      horizon: true,
    },
  });
}

export function analysisHistory(
  db: PrismaClient,
  instrumentId: number,
  strategy: Strategy,
  engineVersion: string,
  limit: number,
  before?: Date,
) {
  return db.analysis.findMany({
    where: {
      spotInstrumentId: instrumentId,
      strategy,
      engineVersion,
      ...(before ? { asOf: { lt: before } } : {}),
    },
    orderBy: { asOf: 'desc' },
    take: limit,
    select: { asOf: true, status: true, direction: true, score: true, coverage: true },
  });
}

export interface CandleRow {
  open_time: Date;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

export async function candles(
  db: PrismaClient,
  instrumentId: number,
  interval: Interval,
  limit: number,
  before?: Date,
) {
  const beforeClause = before ? Prisma.sql`AND "open_time" < ${before}` : Prisma.empty;
  const rows = await db.$queryRaw<CandleRow[]>`
    SELECT "open_time", trim_scale("open")::text AS open, trim_scale("high")::text AS high,
      trim_scale("low")::text AS low, trim_scale("close")::text AS close, trim_scale("volume")::text AS volume
    FROM "cryptoradar"."candle"
    WHERE "instrument_id" = ${instrumentId} AND "interval" = ${interval}::"cryptoradar"."KlineInterval" ${beforeClause}
    ORDER BY "open_time" DESC LIMIT ${limit}`;
  return rows.reverse();
}

export function engineConfig(db: PrismaClient, version: string) {
  return db.engineConfig.findUnique({
    where: { version },
    select: { version: true, configHash: true, config: true, createdAt: true },
  });
}

export function lastWorkerBeat(db: PrismaClient) {
  return db.workerHeartbeat.findFirst({
    orderBy: { lastBeatAt: 'desc' },
    select: { lastBeatAt: true },
  });
}
