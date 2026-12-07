import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import type { DatabaseHealth } from '@cryptoradar/db';
import type { Logger } from '@cryptoradar/logger';

export interface AppDependencies {
  logger: Logger;
  checkDatabase: () => Promise<DatabaseHealth>;
  version: string;
  now?: () => Date;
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
