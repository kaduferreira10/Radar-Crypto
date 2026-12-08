import { z } from 'zod';
import { ApiError, apiBaseUrl } from './api.ts';

/**
 * Cliente do painel do administrador (proposta 0005). Usa o cookie de sessão
 * (`credentials: 'include'`), por isso só funciona com o site no ar e a API
 * configurada para aceitar esta origem. Respostas validadas com Zod.
 */

const IsoDate = z.iso.datetime({ offset: true });

const SetupStateSchema = z.object({ needed: z.boolean(), codeConfigured: z.boolean() });
const MeSchema = z.object({ id: z.string(), email: z.string(), name: z.string() });
export type AdminUser = z.infer<typeof MeSchema>;

const StatusSchema = z.object({
  checkedAt: IsoDate,
  worker: z.object({
    lastBeatAt: IsoDate.nullable(),
    version: z.string().nullable(),
    running: z.boolean(),
  }),
  lastRuns: z.array(
    z.object({
      strategy: z.string(),
      status: z.string().nullable(),
      startedAt: IsoDate.nullable(),
      finishedAt: IsoDate.nullable(),
      assetsTotal: z.number(),
      withDirection: z.number(),
      failed: z.number(),
    }),
  ),
  openDataGaps: z.number(),
  database: z.object({ sizeBytes: z.number(), limitBytes: z.number(), usedPercent: z.number() }),
  aiUsage: z.null(),
});
export type AdminStatus = z.infer<typeof StatusSchema>;

export type UniverseSegment = 'CRYPTO' | 'TOKENIZED_STOCK';

const UniverseSchema = z.object({
  segment: z.enum(['CRYPTO', 'TOKENIZED_STOCK']),
  /** Pares novos que parecem ações tokenizadas e ainda não foram classificados. */
  pendingClassification: z.array(z.string()),
  active: z
    .object({
      snapshotId: z.number(),
      selectedAt: IsoDate,
      criteriaVersion: z.string().nullable(),
      method: z.enum(['SPOT_ONLY', 'SPOT_WITH_PERPETUAL']).nullable(),
      eligibleCount: z.number(),
      changes: z
        .object({
          added: z.array(z.string()),
          removed: z.array(z.object({ spotSymbol: z.string(), reason: z.string() })),
          kept: z.array(z.string()),
        })
        .nullable(),
      members: z.array(
        z.object({
          rank: z.number(),
          symbol: z.string(),
          baseAsset: z.string(),
          medianQuoteVolume: z.string(),
          perpetual: z.string().nullable(),
        }),
      ),
    })
    .nullable(),
  lastAttempt: z
    .object({
      status: z.string(),
      startedAt: IsoDate,
      finishedAt: IsoDate.nullable(),
      errorCode: z.string().nullable(),
      problems: z.array(z.string()),
    })
    .nullable(),
  nextScheduledAt: IsoDate,
});
export type AdminUniverse = z.infer<typeof UniverseSchema>;

const InterpretationValueSchema = z.object({
  mode: z.enum(['rules', 'ai']),
  aiModel: z.string(),
  aiMonthlyBudgetUsd: z.number(),
  aiPolicy: z.enum(['directional_only', 'all']),
});
export type InterpretationValue = z.infer<typeof InterpretationValueSchema>;

const SettingSchema = z.object({
  value: InterpretationValueSchema,
  isDefault: z.boolean(),
  updatedAt: IsoDate.nullable(),
  updatedBy: z.string().nullable(),
});

const SettingsSchema = z.object({
  interpretation: SettingSchema,
  ai: z.object({
    available: z.boolean(),
    reasons: z.array(z.string()),
    keyConfigured: z.boolean(),
  }),
  aiModels: z.array(
    z.object({ id: z.string(), label: z.string(), costPerInterpretationUsd: z.number() }),
  ),
});
export type AdminSettings = z.infer<typeof SettingsSchema>;

const ChangesSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      key: z.string(),
      oldValue: z.unknown(),
      newValue: z.unknown(),
      changedBy: z.string(),
      changedAt: IsoDate,
    }),
  ),
});
export type SettingChange = z.infer<typeof ChangesSchema>['items'][number];

const ErrorSchema = z.object({
  error: z.object({ message: z.string(), reasons: z.array(z.string()).optional() }).optional(),
  message: z.string().optional(),
});

/** Erro com a mensagem que a API devolveu (já em português no painel). */
export class AdminApiError extends ApiError {
  constructor(
    message: string,
    status: number,
    readonly reasons: string[] = [],
  ) {
    super(message, status);
    this.name = 'AdminApiError';
  }
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  schema: z.ZodType<T> | null,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${apiBaseUrl()}${path}`, {
    method,
    credentials: 'include',
    headers: {
      accept: 'application/json',
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ErrorSchema.safeParse(json);
    const message =
      (parsed.success && (parsed.data.error?.message ?? parsed.data.message)) ||
      `A API respondeu ${res.status}`;
    throw new AdminApiError(
      message,
      res.status,
      parsed.success ? (parsed.data.error?.reasons ?? []) : [],
    );
  }
  if (!schema) return undefined as T;
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiError('Resposta da API em formato inesperado', res.status);
  return parsed.data;
}

export const adminApi = {
  setupState: () => request('GET', '/admin/setup', SetupStateSchema),
  setup: (input: { code: string; name: string; email: string; password: string }) =>
    request('POST', '/admin/setup', null, input),
  signIn: (email: string, password: string) =>
    request('POST', '/auth/sign-in/email', null, { email, password }),
  signOut: () => request('POST', '/auth/sign-out', null, {}),
  me: () => request('GET', '/admin/me', MeSchema),
  status: () => request('GET', '/admin/status', StatusSchema),
  universe: (segment: UniverseSegment) =>
    request('GET', `/admin/universe?segment=${segment}`, UniverseSchema),
  settings: () => request('GET', '/admin/settings', SettingsSchema),
  saveInterpretation: (value: InterpretationValue) =>
    request('PUT', '/admin/settings/interpretation', z.object({ changed: z.boolean() }), value),
  changes: () => request('GET', '/admin/changes?limit=50', ChangesSchema),
};
