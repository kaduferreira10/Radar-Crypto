import { Hono, type Context } from 'hono';
import { z } from 'zod';
import {
  ASSET_CLASSES,
  INFORMATIONAL_DISCLAIMER,
  TOKENIZED_STOCK_DISCLAIMER,
  IntervalSchema,
  StrategySchema,
  type Direction,
  type Strategy,
} from '@cryptoradar/core';
import type { PrismaClient } from '@cryptoradar/db';
import { ENGINE_CONFIG, type AnalysisStatus } from '@cryptoradar/engine';
import { findForbiddenTerm, interpretByRules, RULES_VERSION } from '@cryptoradar/interpretation';
import * as q from './queries.ts';

const SymbolSchema = z.string().regex(/^[A-Z0-9]{2,40}$/, 'símbolo inválido (ex.: BTCUSDT)');
const DirectionFilter = z.enum(['BULLISH', 'BEARISH', 'NEUTRAL']);
/** Seção do radar; sem o parâmetro, as criptomoedas (compatível com a v1 original). */
const AssetClassFilter = z.enum(ASSET_CLASSES).default('CRYPTO');

/** Cabeçalho de cache: dados mudam no fechamento de candle; 30 s de frescor basta. */
const CACHE_SHORT = 'public, max-age=30, stale-while-revalidate=60';

function invalid(c: Context, error: z.ZodError) {
  return c.json(
    {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Parâmetros inválidos',
        issues: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
    },
    400,
  );
}

/** Formato gravado de cada fator (proposta 0002, formato A). */
const StoredFactors = z.array(
  z.object({
    id: z.string(),
    tf: IntervalSchema,
    signal: z.number().nullable(),
    values: z.record(z.string(), z.number().nullable()),
  }),
);

/**
 * Resumo automático por regras (gratuito, sem IA), calculado da análise gravada.
 * Determinístico: a versão das regras acompanha o texto para auditoria. Se o
 * texto violar a regra de produto (termo proibido), não é publicado.
 */
function rulesSummary(
  strategy: Strategy,
  a: {
    status: AnalysisStatus | 'FAILED';
    direction: Direction | null;
    score: number | null;
    coverage: number | null;
    flags: string[];
    factors: unknown;
  },
) {
  // Análise que falhou não tem fatores para resumir.
  if (a.status === 'FAILED') return null;
  const factors = StoredFactors.safeParse(a.factors);
  if (!factors.success) return null;
  const output = interpretByRules({
    strategy,
    status: a.status,
    direction: a.direction,
    score: a.score,
    coverage: a.coverage,
    flags: a.flags,
    factors: factors.data,
  });
  if (findForbiddenTerm(output)) return null;
  return { kind: 'rules' as const, version: RULES_VERSION, ...output };
}

const notFound = (c: Context, what: string) =>
  c.json({ error: { code: 'NOT_FOUND', message: `${what} não encontrado` } }, 404);

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/**
 * API pública v1 (somente leitura). Toda resposta com análise leva o aviso
 * informativo: o score mede ALINHAMENTO de evidências, não probabilidade.
 */
export function createV1Routes(db: PrismaClient, options: { engineVersion?: string } = {}) {
  const engineVersion = options.engineVersion ?? ENGINE_CONFIG.version;
  const app = new Hono();

  app.get('/meta', async (c) => {
    const [config, beat] = await Promise.all([
      q.engineConfig(db, engineVersion),
      q.lastWorkerBeat(db),
    ]);
    c.header('Cache-Control', CACHE_SHORT);
    return c.json({
      disclaimer: INFORMATIONAL_DISCLAIMER,
      engine: config
        ? {
            version: config.version,
            configHash: config.configHash,
            registeredAt: iso(config.createdAt),
            config: config.config,
          }
        : { version: engineVersion, configHash: null, registeredAt: null, config: null },
      strategies: StrategySchema.options.map((s) => ({ id: s, ...ENGINE_CONFIG.strategies[s] })),
      worker: { lastHeartbeatAt: iso(beat?.lastBeatAt) },
    });
  });

  app.get('/radar', async (c) => {
    const parsed = z
      .object({
        strategy: StrategySchema,
        direction: DirectionFilter.optional(),
        assetClass: AssetClassFilter,
      })
      .safeParse(c.req.query());
    if (!parsed.success) return invalid(c, parsed.error);
    const { strategy, direction, assetClass } = parsed.data;
    const rows = await q.latestAnalyses(db, strategy, engineVersion, assetClass);
    const prices = new Map(
      (
        await q.latestPrices(
          db,
          rows.map((r) => r.instrument_id),
        )
      ).map((p) => [p.instrument_id, p]),
    );
    const items = rows
      .filter((r) => !direction || r.direction === direction)
      .map((r) => {
        const price = prices.get(r.instrument_id);
        return {
          symbol: r.symbol,
          baseAsset: r.base_asset,
          /** Passo de preço do instrumento, para formatar sem inventar casas decimais. */
          tickSize: r.tick_size,
          asOf: iso(r.as_of),
          status: r.status,
          direction: r.direction,
          score: r.score,
          /** |score|: força do alinhamento (0–100), exibida junto da direção. */
          strength: r.score === null ? null : Math.abs(r.score),
          coverage: r.coverage,
          flags: r.flags ?? [],
          price: price
            ? {
                last: price.close,
                candleOpenTime: iso(price.open_time),
                change24hPercent: price.change_24h_percent,
              }
            : null,
        };
      })
      // Publicáveis primeiro (com direção), depois por força; desempate estável por símbolo.
      .sort(
        (a, b) =>
          Number(b.direction !== null) - Number(a.direction !== null) ||
          (b.strength ?? -1) - (a.strength ?? -1) ||
          a.symbol.localeCompare(b.symbol),
      );
    c.header('Cache-Control', CACHE_SHORT);
    return c.json({
      disclaimer: INFORMATIONAL_DISCLAIMER,
      assetClass,
      assetDisclaimer: assetClass === 'TOKENIZED_STOCK' ? TOKENIZED_STOCK_DISCLAIMER : null,
      strategy,
      horizon: ENGINE_CONFIG.strategies[strategy].horizon,
      engineVersion,
      items,
    });
  });

  app.get('/assets/:symbol', async (c) => {
    const symbol = SymbolSchema.safeParse(c.req.param('symbol'));
    if (!symbol.success) return invalid(c, symbol.error);
    const asset = await q.findPublicAsset(db, symbol.data, engineVersion);
    if (!asset) return notFound(c, 'Ativo');
    const analyses: Partial<Record<Strategy, unknown>> = {};
    for (const strategy of StrategySchema.options) {
      const a = await q.latestAnalysisDetail(db, asset.id, strategy, engineVersion);
      analyses[strategy] = a
        ? {
            asOf: iso(a.asOf),
            horizon: a.horizon,
            status: a.status,
            direction: a.direction,
            score: a.score,
            strength: a.score === null ? null : Math.abs(a.score),
            coverage: a.coverage,
            flags: a.flags,
            factors: a.factors,
            dataWindow: a.dataWindow,
            context: a.context,
            summary: rulesSummary(strategy, a),
          }
        : null;
    }
    const [price] = await q.latestPrices(db, [asset.id]);
    c.header('Cache-Control', CACHE_SHORT);
    return c.json({
      disclaimer: INFORMATIONAL_DISCLAIMER,
      assetClass: asset.assetClass,
      assetDisclaimer: asset.assetClass === 'TOKENIZED_STOCK' ? TOKENIZED_STOCK_DISCLAIMER : null,
      symbol: asset.symbol,
      baseAsset: asset.baseAsset,
      quoteAsset: asset.quoteAsset,
      tickSize: asset.tickSize ? asset.tickSize.toFixed() : null,
      engineVersion,
      price: price
        ? {
            last: price.close,
            candleOpenTime: iso(price.open_time),
            change24hPercent: price.change_24h_percent,
          }
        : null,
      analyses,
    });
  });

  app.get('/assets/:symbol/history', async (c) => {
    const symbol = SymbolSchema.safeParse(c.req.param('symbol'));
    const query = z
      .object({
        strategy: StrategySchema,
        limit: z.coerce.number().int().min(1).max(500).default(100),
        before: z.iso.datetime().optional(),
      })
      .safeParse(c.req.query());
    if (!symbol.success) return invalid(c, symbol.error);
    if (!query.success) return invalid(c, query.error);
    const asset = await q.findPublicAsset(db, symbol.data, engineVersion);
    if (!asset) return notFound(c, 'Ativo');
    const { strategy, limit, before } = query.data;
    const rows = await q.analysisHistory(
      db,
      asset.id,
      strategy,
      engineVersion,
      limit,
      before ? new Date(before) : undefined,
    );
    c.header('Cache-Control', CACHE_SHORT);
    return c.json({
      disclaimer: INFORMATIONAL_DISCLAIMER,
      assetDisclaimer: asset.assetClass === 'TOKENIZED_STOCK' ? TOKENIZED_STOCK_DISCLAIMER : null,
      symbol: asset.symbol,
      strategy,
      engineVersion,
      items: rows.map((r) => ({ ...r, asOf: iso(r.asOf) })),
    });
  });

  app.get('/assets/:symbol/candles', async (c) => {
    const symbol = SymbolSchema.safeParse(c.req.param('symbol'));
    const query = z
      .object({
        interval: IntervalSchema,
        limit: z.coerce.number().int().min(1).max(1000).default(500),
        before: z.iso.datetime().optional(),
      })
      .safeParse(c.req.query());
    if (!symbol.success) return invalid(c, symbol.error);
    if (!query.success) return invalid(c, query.error);
    const asset = await q.findPublicAsset(db, symbol.data, engineVersion);
    if (!asset) return notFound(c, 'Ativo');
    const { interval, limit, before } = query.data;
    const rows = await q.candles(
      db,
      asset.id,
      interval,
      limit,
      before ? new Date(before) : undefined,
    );
    c.header('Cache-Control', CACHE_SHORT);
    return c.json({
      symbol: asset.symbol,
      interval,
      source: 'Binance Spot (candles fechados)',
      /** [openTime ISO, open, high, low, close, volume] — decimais como texto (exatos). */
      items: rows.map((r) => [iso(r.open_time), r.open, r.high, r.low, r.close, r.volume]),
    });
  });

  return app;
}
