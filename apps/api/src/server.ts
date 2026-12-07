import { serve } from '@hono/node-server';
import { apiEnvSchema, parseEnv } from '@cryptoradar/config';
import { checkDatabaseHealth, createPrismaClient } from '@cryptoradar/db';
import { createLogger } from '@cryptoradar/logger';
import { createApp } from './app.ts';

const env = parseEnv(apiEnvSchema);
const logger = createLogger({ level: env.LOG_LEVEL, bindings: { service: 'api' } });
const prisma = createPrismaClient({ databaseUrl: env.DATABASE_URL });

const app = createApp({
  logger,
  version: process.env.npm_package_version ?? '0.0.0',
  checkDatabase: () => checkDatabaseHealth(prisma),
});

const server = serve({ fetch: app.fetch, port: env.API_PORT }, (info) => {
  logger.info('API iniciada', { port: info.port });
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('encerrando API', { signal });
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
