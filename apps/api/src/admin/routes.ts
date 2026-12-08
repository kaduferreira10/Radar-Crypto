import { createHash, timingSafeEqual } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { nextUniverseRefreshAt, StrategySchema } from '@cryptoradar/core';
import { Prisma, type PrismaClient } from '@cryptoradar/db';
import { MIN_PASSWORD_LENGTH, type Auth } from './auth.ts';
import {
  AI_MODELS,
  aiUnavailableReasons,
  SETTINGS,
  SettingKeySchema,
  type SettingKey,
} from './settings.ts';

export interface AdminDependencies {
  db: PrismaClient;
  auth: Auth;
  /** ADMIN_SETUP_CODE. Ausente: o primeiro acesso fica fechado. */
  setupCode?: string | undefined;
  /** Só a presença da chave da IA (o valor nunca chega aqui). */
  aiKeyConfigured: boolean;
  databaseSizeLimitBytes: number;
  now?: () => Date;
}

/** Worker sem sinal por mais que isto aparece como parado no painel. */
const WORKER_STALE_MS = 3 * 60_000;
/** Primeiro acesso: no máximo 10 tentativas erradas por hora (no processo todo). */
const SETUP_MAX_FAILURES = 10;
const SETUP_WINDOW_MS = 60 * 60_000;

const SetupBody = z
  .object({
    code: z.string().min(1).max(200),
    name: z.string().trim().min(1).max(80),
    email: z.email().max(200),
    password: z.string().min(MIN_PASSWORD_LENGTH).max(128),
  })
  .strict();

/** Jobs da seleção do universo em ingestion_run, por seção (gravados pelo worker). */
const UNIVERSE_REFRESH_JOBS = {
  CRYPTO: 'universe:refresh',
  TOKENIZED_STOCK: 'universe:refresh:stocks',
} as const;
const UniverseQuery = z.object({
  segment: z.enum(['CRYPTO', 'TOKENIZED_STOCK']).default('CRYPTO'),
});

const ChangesQuery = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) });

function sameSecret(a: string, b: string): boolean {
  // Compara resumos de tamanho fixo em tempo constante (não vaza o tamanho do código).
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** JSON com chaves ordenadas: o jsonb do PostgreSQL não preserva a ordem. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

function error(
  c: Context,
  status: 400 | 401 | 403 | 404 | 409 | 429,
  code: string,
  message: string,
) {
  return c.json({ error: { code, message } }, status);
}

type Variables = { admin: { id: string; email: string; name: string } };

export function createAdminRoutes(deps: AdminDependencies) {
  const now = deps.now ?? (() => new Date());
  const app = new Hono<{ Variables: Variables }>();

  // Sem cache em nenhuma resposta do painel.
  app.use(async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });

  // ---------------------------------------------------------------- primeiro acesso
  let setupFailures: number[] = [];
  let setupInFlight = false;

  const adminExists = async () => (await deps.db.user.count()) > 0;

  app.get('/setup', async (c) =>
    c.json({ needed: !(await adminExists()), codeConfigured: Boolean(deps.setupCode) }),
  );

  app.post('/setup', async (c) => {
    if (!deps.setupCode) {
      return error(
        c,
        403,
        'SETUP_DISABLED',
        'Primeiro acesso desligado: ADMIN_SETUP_CODE não definido',
      );
    }
    const t = now().getTime();
    setupFailures = setupFailures.filter((at) => t - at < SETUP_WINDOW_MS);
    if (setupFailures.length >= SETUP_MAX_FAILURES) {
      return error(c, 429, 'TOO_MANY_ATTEMPTS', 'Muitas tentativas. Tente de novo em uma hora.');
    }
    const parsed = SetupBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) {
      return error(
        c,
        400,
        'VALIDATION_ERROR',
        `Preencha nome, e-mail válido e senha com ${MIN_PASSWORD_LENGTH} a 128 caracteres`,
      );
    }
    if (!sameSecret(parsed.data.code, deps.setupCode)) {
      setupFailures.push(t);
      return error(c, 403, 'INVALID_CODE', 'Código de primeiro acesso incorreto');
    }
    // Uma criação por vez neste processo (a API roda em uma única instância).
    if (setupInFlight) return error(c, 409, 'SETUP_IN_PROGRESS', 'Primeiro acesso em andamento');
    setupInFlight = true;
    try {
      if (await adminExists()) {
        return error(c, 409, 'ADMIN_EXISTS', 'O administrador já foi criado');
      }
      const ctx = await deps.auth.$context;
      const hash = await ctx.password.hash(parsed.data.password);
      const user = await ctx.internalAdapter.createUser(
        {
          name: parsed.data.name,
          email: parsed.data.email.toLowerCase(),
          emailVerified: true,
        },
        { method: 'admin' },
      );
      await ctx.internalAdapter.linkAccount({
        userId: user.id,
        providerId: 'credential',
        accountId: user.id,
        password: hash,
      });
      return c.json({ created: true }, 201);
    } finally {
      setupInFlight = false;
    }
  });

  // ---------------------------------------------------------------- área restrita
  app.use('*', async (c, next) => {
    const session = await deps.auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return error(c, 401, 'UNAUTHENTICATED', 'Entre com e-mail e senha');
    c.set('admin', { id: session.user.id, email: session.user.email, name: session.user.name });
    await next();
  });

  app.get('/me', (c) => c.json(c.get('admin')));

  app.get('/status', async (c) => {
    const [beat, runs, openGaps, size] = await Promise.all([
      deps.db.workerHeartbeat.findFirst({
        orderBy: { lastBeatAt: 'desc' },
        select: { lastBeatAt: true, version: true },
      }),
      Promise.all(
        StrategySchema.options.map((strategy) =>
          deps.db.analysisRun.findFirst({
            where: { strategy },
            orderBy: { startedAt: 'desc' },
            select: {
              strategy: true,
              status: true,
              startedAt: true,
              finishedAt: true,
              assetsTotal: true,
              withDirection: true,
              failed: true,
            },
          }),
        ),
      ),
      deps.db.dataGap.count({ where: { status: 'OPEN' } }),
      deps.db.$queryRaw<{ size: bigint }[]>`SELECT pg_database_size(current_database()) AS size`,
    ]);
    const lastBeatAt = beat?.lastBeatAt ?? null;
    const sizeBytes = Number(size[0]?.size ?? 0);
    return c.json({
      checkedAt: now().toISOString(),
      worker: {
        lastBeatAt: lastBeatAt?.toISOString() ?? null,
        version: beat?.version ?? null,
        running: lastBeatAt !== null && now().getTime() - lastBeatAt.getTime() < WORKER_STALE_MS,
      },
      lastRuns: StrategySchema.options.map((strategy, i) => {
        const run = runs[i];
        return {
          strategy,
          status: run?.status ?? null,
          startedAt: run?.startedAt.toISOString() ?? null,
          finishedAt: run?.finishedAt?.toISOString() ?? null,
          assetsTotal: run?.assetsTotal ?? 0,
          withDirection: run?.withDirection ?? 0,
          failed: run?.failed ?? 0,
        };
      }),
      openDataGaps: openGaps,
      database: {
        sizeBytes,
        limitBytes: deps.databaseSizeLimitBytes,
        usedPercent: Math.round((sizeBytes / deps.databaseSizeLimitBytes) * 1000) / 10,
      },
      // Sem provedor de IA implementado não há consumo a mostrar.
      aiUsage: null,
    });
  });

  // Moedas acompanhadas: seleção vigente, última tentativa e próxima atualização.
  app.get('/universe', async (c) => {
    const query = UniverseQuery.safeParse(c.req.query());
    if (!query.success) return error(c, 400, 'VALIDATION_ERROR', 'Seção inválida');
    const { segment } = query.data;
    const [snapshot, pendingSources, attempt] = await Promise.all([
      deps.db.universeSnapshot.findFirst({
        where: { isActive: true, segment },
        include: {
          members: {
            orderBy: { rank: 'asc' },
            select: {
              rank: true,
              medianQuoteVolume: true,
              spot: { select: { symbol: true, baseAsset: true } },
              perpetual: { select: { symbol: true } },
            },
          },
        },
      }),
      // Pares que podem ser bStocks ainda não conferidos (proposta 0008, S2).
      deps.db.universeSnapshot.findMany({
        where: { isActive: true },
        select: { exclusions: true },
      }),
      deps.db.ingestionRun.findFirst({
        where: { job: UNIVERSE_REFRESH_JOBS[segment] },
        orderBy: { startedAt: 'desc' },
        select: { status: true, startedAt: true, finishedAt: true, errorCode: true, details: true },
      }),
    ]);
    const pendingClassification = [
      ...new Set(
        pendingSources.flatMap((p) =>
          Array.isArray(p.exclusions)
            ? p.exclusions.flatMap((e) => {
                const item = e as { spotSymbol?: unknown; reason?: unknown };
                return item.reason === 'PENDING_CLASSIFICATION' &&
                  typeof item.spotSymbol === 'string'
                  ? [item.spotSymbol]
                  : [];
              })
            : [],
        ),
      ),
    ].sort();
    const criteria = snapshot?.criteria as { version?: unknown } | undefined;
    const details = attempt?.details as { problems?: unknown } | null | undefined;
    return c.json({
      segment,
      pendingClassification,
      active: snapshot
        ? {
            snapshotId: snapshot.id,
            selectedAt: snapshot.createdAt.toISOString(),
            criteriaVersion: typeof criteria?.version === 'string' ? criteria.version : null,
            method: snapshot.method,
            eligibleCount: snapshot.eligibleCount,
            changes: snapshot.changes ?? null,
            members: snapshot.members.map((m) => ({
              rank: m.rank,
              symbol: m.spot.symbol,
              baseAsset: m.spot.baseAsset,
              medianQuoteVolume: m.medianQuoteVolume.toString(),
              perpetual: m.perpetual?.symbol ?? null,
            })),
          }
        : null,
      lastAttempt: attempt
        ? {
            status: attempt.status,
            startedAt: attempt.startedAt.toISOString(),
            finishedAt: attempt.finishedAt?.toISOString() ?? null,
            errorCode: attempt.errorCode,
            problems: Array.isArray(details?.problems)
              ? details.problems.filter((p): p is string => typeof p === 'string')
              : [],
          }
        : null,
      nextScheduledAt: new Date(nextUniverseRefreshAt(now().getTime())).toISOString(),
    });
  });

  const readSetting = async (key: SettingKey) => {
    const row = await deps.db.appSetting.findUnique({ where: { key } });
    const parsed = row ? SETTINGS[key].schema.safeParse(row.value) : null;
    return {
      value: parsed?.success ? parsed.data : SETTINGS[key].defaults,
      isDefault: !parsed?.success,
      updatedAt: parsed?.success ? row!.updatedAt.toISOString() : null,
      updatedBy: parsed?.success ? row!.updatedBy : null,
    };
  };

  const aiStatus = () => {
    const reasons = aiUnavailableReasons({ keyConfigured: deps.aiKeyConfigured });
    return { available: reasons.length === 0, reasons, keyConfigured: deps.aiKeyConfigured };
  };

  app.get('/settings', async (c) =>
    c.json({
      interpretation: await readSetting('interpretation'),
      ai: aiStatus(),
      aiModels: AI_MODELS,
    }),
  );

  app.put('/settings/:key', async (c) => {
    const key = SettingKeySchema.safeParse(c.req.param('key'));
    if (!key.success) return error(c, 404, 'NOT_FOUND', 'Configuração desconhecida');
    const body = SETTINGS[key.data].schema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) {
      return c.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Valores inválidos',
            issues: body.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
          },
        },
        400,
      );
    }
    const ai = aiStatus();
    if (key.data === 'interpretation' && body.data.mode === 'ai' && !ai.available) {
      return c.json(
        {
          error: {
            code: 'AI_UNAVAILABLE',
            message: 'A IA ainda não pode ser ligada',
            reasons: ai.reasons,
          },
        },
        409,
      );
    }
    const admin = c.get('admin');
    const value = body.data as Prisma.InputJsonObject;
    const changed = await deps.db.$transaction(async (tx) => {
      // Trava a linha (ou a ausência dela) para que duas mudanças não se cruzem no histórico.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`app_setting:${key.data}`}))`;
      const current = await tx.appSetting.findUnique({ where: { key: key.data } });
      if (current && canonical(current.value) === canonical(value)) return false;
      await tx.appSetting.upsert({
        where: { key: key.data },
        create: { key: key.data, value, updatedBy: admin.email, updatedAt: now() },
        update: { value, updatedBy: admin.email, updatedAt: now() },
      });
      await tx.settingChange.create({
        data: {
          key: key.data,
          oldValue: current ? (current.value as Prisma.InputJsonValue) : Prisma.DbNull,
          newValue: value,
          changedBy: admin.email,
          changedAt: now(),
        },
      });
      return true;
    });
    return c.json({ changed, setting: await readSetting(key.data) });
  });

  app.get('/changes', async (c) => {
    const q = ChangesQuery.safeParse(c.req.query());
    if (!q.success) return error(c, 400, 'VALIDATION_ERROR', 'limit deve ser de 1 a 200');
    const rows = await deps.db.settingChange.findMany({
      orderBy: { id: 'desc' },
      take: q.data.limit,
    });
    return c.json({
      items: rows.map((r) => ({
        id: r.id.toString(),
        key: r.key,
        oldValue: r.oldValue,
        newValue: r.newValue,
        changedBy: r.changedBy,
        changedAt: r.changedAt.toISOString(),
      })),
    });
  });

  return app;
}
