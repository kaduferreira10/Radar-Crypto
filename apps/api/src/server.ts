import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { apiEnvSchema, describeDatabaseUrl, parseEnv } from '@cryptoradar/config';
import { checkDatabaseHealth, createPrismaClient, prismaOptionsFromEnv } from '@cryptoradar/db';
import { createLogger } from '@cryptoradar/logger';
import { createAuth } from './admin/auth.ts';
import { createApp } from './app.ts';
import { createWebAssets } from './http/web.ts';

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

const admin =
  env.BETTER_AUTH_SECRET && env.BETTER_AUTH_URL
    ? {
        auth: createAuth({
          db: prisma,
          secret: env.BETTER_AUTH_SECRET,
          baseURL: env.BETTER_AUTH_URL,
          trustedOrigins: env.API_CORS_ORIGINS ?? [],
          production: env.NODE_ENV === 'production',
        }),
        setupCode: env.ADMIN_SETUP_CODE,
        aiKeyConfigured: Boolean(env.ANTHROPIC_API_KEY),
        databaseSizeLimitBytes: env.DATABASE_SIZE_LIMIT_MB * 1_048_576,
      }
    : undefined;
logger.info('limites de requisição', {
  perMinute: env.API_RATE_LIMIT_PER_MINUTE,
  clientIpHeader: env.CLIENT_IP_HEADER ?? '(conexão)',
});
logger.info(admin ? 'painel do administrador ligado' : 'painel do administrador desligado', {
  setupCode: Boolean(env.ADMIN_SETUP_CODE),
});

// Site montado (vite build) no mesmo endereço da API (proposta 0006).
const webDistDir = env.WEB_DIST_DIR ?? fileURLToPath(new URL('../../web/dist', import.meta.url));
const web = createWebAssets(webDistDir);
if (web) logger.info('site entregue pela API', { dir: webDistDir });
else if (env.WEB_DIST_DIR) logger.warn('WEB_DIST_DIR sem index.html: site desligado');

const app = createApp({
  logger,
  version: process.env.npm_package_version ?? '0.0.0',
  checkDatabase: () => checkDatabaseHealth(prisma),
  db: prisma,
  ...(env.API_CORS_ORIGINS ? { corsOrigins: env.API_CORS_ORIGINS } : {}),
  ...(admin ? { admin } : {}),
  ...(env.CLIENT_IP_HEADER ? { clientIpHeader: env.CLIENT_IP_HEADER } : {}),
  rateLimitPerMinute: env.API_RATE_LIMIT_PER_MINUTE,
  ...(web ? { web } : {}),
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
