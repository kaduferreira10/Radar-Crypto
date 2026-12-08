import {
  ASSET_CLASSES,
  DirectionSchema,
  HorizonSchema,
  IntervalSchema,
  StrategySchema,
  type AssetClass,
  type Interval,
  type Strategy,
} from '@cryptoradar/core';
import { z } from 'zod';
import { snapshotFile } from './snapshot-path.ts';

/**
 * Cliente tipado da API pública v1. As respostas são VALIDADAS com Zod: se a API
 * mudar de formato, a tela mostra erro em vez de exibir dado mal interpretado.
 * Decimais (preços, volumes, tickSize) chegam como texto exato e assim ficam.
 */

const Decimal = z.string().regex(/^-?\d+(\.\d+)?$/, 'decimal inválido');
const IsoDate = z.iso.datetime({ offset: true });
const StatusSchema = z.enum(['COMPLETE', 'PARTIAL', 'INSUFFICIENT_DATA', 'STALE']);
export type AnalysisStatus = z.infer<typeof StatusSchema>;

const PriceSchema = z
  .object({ last: Decimal, candleOpenTime: IsoDate, change24hPercent: Decimal.nullable() })
  .nullable();
export type Price = z.infer<typeof PriceSchema>;

const AssetClassSchema = z.enum(ASSET_CLASSES);

const RadarItemSchema = z.object({
  symbol: z.string(),
  baseAsset: z.string(),
  tickSize: Decimal.nullable(),
  asOf: IsoDate,
  status: StatusSchema,
  direction: DirectionSchema.nullable(),
  score: z.number().int().nullable(),
  strength: z.number().int().nullable(),
  coverage: z.number().int().nullable(),
  flags: z.array(z.string()),
  price: PriceSchema,
});
export type RadarItem = z.infer<typeof RadarItemSchema>;

const RadarSchema = z.object({
  disclaimer: z.string(),
  strategy: StrategySchema,
  horizon: HorizonSchema,
  engineVersion: z.string(),
  // Defaults: fotos antigas da demonstração não têm estes campos (eram só cripto).
  assetClass: AssetClassSchema.default('CRYPTO'),
  assetDisclaimer: z.string().nullable().default(null),
  items: z.array(RadarItemSchema),
});
export type Radar = z.infer<typeof RadarSchema>;

const FactorSchema = z.object({
  id: z.string(),
  tf: IntervalSchema,
  signal: z.number().nullable(),
  weight: z.number(),
  values: z.record(z.string(), z.number().nullable()),
});
export type Factor = z.infer<typeof FactorSchema>;

/** Resumo em linguagem simples. Hoje: regras (gratuito, sem IA). */
const SummarySchema = z.object({
  kind: z.enum(['rules', 'ai']),
  version: z.string(),
  summary: z.string(),
  supporting: z.array(z.string()),
  opposing: z.array(z.string()),
  neutral: z.array(z.string()),
  limitations: z.array(z.string()),
});
export type Summary = z.infer<typeof SummarySchema>;

const AnalysisDetailSchema = z.object({
  asOf: IsoDate,
  horizon: HorizonSchema,
  status: StatusSchema,
  direction: DirectionSchema.nullable(),
  score: z.number().int().nullable(),
  strength: z.number().int().nullable(),
  coverage: z.number().int().nullable(),
  flags: z.array(z.string()),
  factors: z.array(FactorSchema).nullable(),
  dataWindow: z.unknown(),
  context: z.unknown(),
  summary: SummarySchema.nullable().optional(),
});
export type AnalysisDetail = z.infer<typeof AnalysisDetailSchema>;

const AssetSchema = z.object({
  disclaimer: z.string(),
  symbol: z.string(),
  baseAsset: z.string(),
  quoteAsset: z.string(),
  assetClass: AssetClassSchema.default('CRYPTO'),
  assetDisclaimer: z.string().nullable().default(null),
  tickSize: Decimal.nullable(),
  engineVersion: z.string(),
  price: PriceSchema,
  analyses: z.object({
    DAY_TRADE: AnalysisDetailSchema.nullable(),
    SWING_TRADE: AnalysisDetailSchema.nullable(),
    POSITION_TRADE: AnalysisDetailSchema.nullable(),
  }),
});
export type Asset = z.infer<typeof AssetSchema>;

const HistorySchema = z.object({
  items: z.array(
    z.object({
      asOf: IsoDate,
      status: StatusSchema,
      direction: DirectionSchema.nullable(),
      score: z.number().int().nullable(),
      coverage: z.number().int().nullable(),
    }),
  ),
});
export type HistoryItem = z.infer<typeof HistorySchema>['items'][number];

const CandlesSchema = z.object({
  interval: IntervalSchema,
  source: z.string(),
  items: z.array(z.tuple([IsoDate, Decimal, Decimal, Decimal, Decimal, Decimal])),
});
export type CandleTuple = z.infer<typeof CandlesSchema>['items'][number];

const StrategyMetaSchema = z.object({
  id: StrategySchema,
  horizon: HorizonSchema,
  principal: IntervalSchema,
  trigger: IntervalSchema,
});

const MetaSchema = z.object({
  disclaimer: z.string(),
  engine: z.object({
    version: z.string(),
    configHash: z.string().nullable(),
    registeredAt: IsoDate.nullable(),
    config: z.unknown(),
  }),
  strategies: z.array(StrategyMetaSchema),
  worker: z.object({ lastHeartbeatAt: IsoDate.nullable() }),
});
export type Meta = z.infer<typeof MetaSchema>;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** URL base da API (sem barra final). Vazia = mesma origem. */
export function apiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
}

/**
 * Modo demonstração (build com VITE_SNAPSHOT=1): em vez da API ao vivo, lê
 * arquivos JSON gravados a partir da API real (`scripts/snapshot.ts`). A tela
 * avisa que é uma foto dos dados, com o horário em que foi tirada.
 */
export const SNAPSHOT_MODE = import.meta.env.VITE_SNAPSHOT === '1';

async function getJson<T>(path: string, schema: z.ZodType<T>, signal?: AbortSignal): Promise<T> {
  const url = SNAPSHOT_MODE ? snapshotFile(path) : `${apiBaseUrl()}${path}`;
  const res = await fetch(url, {
    headers: { accept: 'application/json' },
    ...(signal ? { signal } : {}),
  });
  if (!res.ok) {
    throw new ApiError(
      res.status === 404 ? 'Não encontrado' : `A API respondeu ${res.status}`,
      res.status,
    );
  }
  const parsed = schema.safeParse(await res.json());
  if (!parsed.success) throw new ApiError('Resposta da API em formato inesperado', res.status);
  return parsed.data;
}

export const api = {
  meta: (signal?: AbortSignal) => getJson('/v1/meta', MetaSchema, signal),
  /** Só no modo demonstração: quando a foto dos dados foi tirada. */
  snapshotInfo: (signal?: AbortSignal) =>
    getJson('/v1/snapshot-info', z.object({ takenAt: IsoDate, symbols: z.number() }), signal),
  // Cripto sem o parâmetro (padrão da API): mantém o mesmo arquivo na foto da demonstração.
  radar: (strategy: Strategy, assetClass: AssetClass = 'CRYPTO', signal?: AbortSignal) =>
    getJson(
      assetClass === 'CRYPTO'
        ? `/v1/radar?strategy=${strategy}`
        : `/v1/radar?strategy=${strategy}&assetClass=${assetClass}`,
      RadarSchema,
      signal,
    ),
  asset: (symbol: string, signal?: AbortSignal) =>
    getJson(`/v1/assets/${encodeURIComponent(symbol)}`, AssetSchema, signal),
  history: (symbol: string, strategy: Strategy, limit: number, signal?: AbortSignal) =>
    getJson(
      `/v1/assets/${encodeURIComponent(symbol)}/history?strategy=${strategy}&limit=${limit}`,
      HistorySchema,
      signal,
    ),
  candles: (symbol: string, interval: Interval, limit: number, signal?: AbortSignal) =>
    getJson(
      `/v1/assets/${encodeURIComponent(symbol)}/candles?interval=${interval}&limit=${limit}`,
      CandlesSchema,
      signal,
    ),
};
