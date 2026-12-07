import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import type { DatabaseHealth, PrismaClient } from '@cryptoradar/db';
import type { Logger } from '@cryptoradar/logger';
import { createAdminRoutes, type AdminDependencies } from './admin/routes.ts';
import { AUTH_BASE_PATH } from './admin/auth.ts';
import { createV1Routes } from './v1/routes.ts';

export interface AppDependencies {
  logger: Logger;
  checkDatabase: () => Promise<DatabaseHealth>;
  version: string;
  now?: () => Date;
  /** Banco para as rotas públicas /v1 (omitido nos testes que só usam /health). */
  db?: PrismaClient;
  /** Origens com CORS liberado (API_CORS_ORIGINS). Ausente: só mesma origem. */
  corsOrigins?: readonly string[];
  /**
   * Painel do administrador (proposta 0005). Ausente: /auth e /admin respondem
   * 503 (BETTER_AUTH_SECRET/BETTER_AUTH_URL não definidas).
   */
  admin?: Omit<AdminDependencies, 'db'>;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: 'api';
  version: string;
  timestamp: string;
  checks: { database: DatabaseHealth };
}

export function createApp(deps: AppDependencies) {
  const now = deps.now ?? (() => new Date());
  const app = new Hono();

  app.use(secureHeaders());
  if (deps.corsOrigins && deps.corsOrigins.length > 0) {
    // Somente leitura: GET e HEAD; sem credenciais (o radar é público).
    app.use(
      '/v1/*',
      cors({ origin: [...deps.corsOrigins], allowMethods: ['GET', 'HEAD'], maxAge: 600 }),
    );
  }
  if (deps.db) app.route('/v1', createV1Routes(deps.db));

  // Painel: login com cookie, então o CORS aceita credenciais, mas só das origens listadas.
  if (deps.corsOrigins && deps.corsOrigins.length > 0) {
    const adminCors = cors({
      origin: [...deps.corsOrigins],
      allowMethods: ['GET', 'POST', 'PUT'],
      allowHeaders: ['Content-Type'],
      credentials: true,
      maxAge: 600,
    });
    app.use(`${AUTH_BASE_PATH}/*`, adminCors);
    app.use('/admin/*', adminCors);
  }
  if (deps.db && deps.admin) {
    const { auth } = deps.admin;
    app.on(['GET', 'POST'], `${AUTH_BASE_PATH}/*`, (c) => auth.handler(c.req.raw));
    app.route('/admin', createAdminRoutes({ ...deps.admin, db: deps.db }));
  } else {
    const off = (c: Context) =>
      c.json(
        { error: { code: 'ADMIN_DISABLED', message: 'Painel do administrador não configurado' } },
        503,
      );
    app.all(`${AUTH_BASE_PATH}/*`, off);
    app.all('/admin/*', off);
  }

  app.get('/health', async (c) => {
    const database = await deps.checkDatabase();
    const body: HealthResponse = {
      status: database.status === 'up' ? 'ok' : 'degraded',
      service: 'api',
      version: deps.version,
      timestamp: now().toISOString(),
      checks: { database },
    };
    return c.json(body, database.status === 'up' ? 200 : 503);
  });

  app.notFound((c) =>
    c.json({ error: { code: 'NOT_FOUND', message: 'Rota não encontrada' } }, 404),
  );

  app.onError((error, c) => {
    deps.logger.error('erro não tratado na API', { err: error, path: c.req.path });
    return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Erro interno' } }, 500);
  });

  return app;
}
