import { serve } from '@hono/node-server';
import { apiEnvSchema, describeDatabaseUrl, parseEnv } from '@cryptoradar/config';
import { checkDatabaseHealth, createPrismaClient, prismaOptionsFromEnv } from '@cryptoradar/db';
import { createLogger } from '@cryptoradar/logger';
import { createApp } from './app.ts';

const env = parseEnv(apiEnvSchema);
const logger = createLogger({ level: env.LOG_LEVEL, bindings: { service: 'api' } });
const prisma = createPrismaClient(prismaOptionsFromEnv(env, 'cryptoradar-api'));
logDatabaseTarget();

function logDatabaseTarget(): void {
  const { kind, host, port, database } = describeDatabaseUrl(env.DATABASE_URL);
  logger.info('conexão com o banco configurada', {
    kind,
    host,
    port,
    database,
    ssl: env.DATABASE_SSL_MODE,
    poolMax: env.DATABASE_POOL_MAX,
  });
  if (kind === 'supabase-transaction-pooler') {
    logger.warn('pooler em modo transação não é recomendado para processos persistentes');
  }
}

const app = createApp({
  logger,
  version: process.env.npm_package_version ?? '0.0.0',
  checkDatabase: () => checkDatabaseHealth(prisma),
  db: prisma,
  ...(env.API_CORS_ORIGINS ? { corsOrigins: env.API_CORS_ORIGINS } : {}),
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
