import { describeDatabaseUrl, parseEnv, workerEnvSchema } from '@cryptoradar/config';
import { checkDatabaseHealth, createPrismaClient, prismaOptionsFromEnv } from '@cryptoradar/db';
import { hostname } from 'node:os';
import {
  BINANCE_BASE_URLS,
  createHttpClient,
  createSpotMarketClient,
  createUsdmMarketClient,
  createWindowLimiter,
  requestWeightPerMinute,
  USDM_SEPARATE_LIMITS,
} from '@cryptoradar/binance';
import { createLogger } from '@cryptoradar/logger';
import { createIngestionRuntime } from './ingestion-runtime.ts';
import { createWorker } from './worker.ts';

const env = parseEnv(workerEnvSchema);
const logger = createLogger({ level: env.LOG_LEVEL, bindings: { service: 'worker' } });
const prisma = createPrismaClient(prismaOptionsFromEnv(env, 'cryptoradar-worker'));

const databaseTarget = describeDatabaseUrl(env.DATABASE_URL);
logger.info('conexão com o banco configurada', {
  kind: databaseTarget.kind,
  host: databaseTarget.host,
  port: databaseTarget.port,
  database: databaseTarget.database,
  ssl: env.DATABASE_SSL_MODE,
  poolMax: env.DATABASE_POOL_MAX,
});
if (databaseTarget.kind === 'supabase-transaction-pooler') {
  logger.warn('pooler em modo transação não é recomendado para processos persistentes');
}

/**
 * Limite inicial de REQUEST_WEIGHT por minuto. É substituído pelo valor que a
 * própria Binance publica no exchangeInfo, lido antes de qualquer coleta.
 */
const INITIAL_WEIGHT_PER_MINUTE = 1_000;

function binanceClients() {
  const spotLimiter = createWindowLimiter({ limit: INITIAL_WEIGHT_PER_MINUTE, windowMs: 60_000 });
  const spot = createSpotMarketClient(
    createHttpClient({ baseUrl: BINANCE_BASE_URLS.spotMarketData, limiter: spotLimiter }),
  );
  const usdmLimiter = createWindowLimiter({ limit: INITIAL_WEIGHT_PER_MINUTE, windowMs: 60_000 });
  const usdm = env.BINANCE_FUTURES_ENABLED
    ? createUsdmMarketClient(
        createHttpClient({ baseUrl: BINANCE_BASE_URLS.usdm, limiter: usdmLimiter }),
        {
          futuresDataLimiter: createWindowLimiter({
            limit: USDM_SEPARATE_LIMITS.futuresData.requests,
            windowMs: USDM_SEPARATE_LIMITS.futuresData.windowMs,
          }),
          fundingRateLimiter: createWindowLimiter({
            limit: USDM_SEPARATE_LIMITS.fundingRate.requests,
            windowMs: USDM_SEPARATE_LIMITS.fundingRate.windowMs,
          }),
        },
      )
    : undefined;
  return { spot, usdm, limiters: { SPOT: spotLimiter, USDM: usdmLimiter } };
}

const ingestion = env.INGESTION_ENABLED
  ? (() => {
      const clients = binanceClients();
      return createIngestionRuntime({
        db: prisma,
        logger: logger.child({ component: 'ingestion' }),
        spot: clients.spot,
        usdm: clients.usdm,
        config: {
          futuresEnabled: env.BINANCE_FUTURES_ENABLED,
          symbolsOverride: env.INGESTION_SYMBOLS,
          storageLimitBytes: env.DATABASE_SIZE_LIMIT_MB * 1_048_576,
        },
        onRateLimits: (market, rateLimits) => {
          const limit = requestWeightPerMinute(rateLimits);
          if (limit !== undefined) clients.limiters[market].setLimit(limit);
        },
      });
    })()
  : undefined;

const workerId = `worker-${hostname()}`.slice(0, 80);
const startedAt = new Date();

const worker = createWorker({
  logger,
  checkDatabase: () => checkDatabaseHealth(prisma),
  heartbeatIntervalMs: 60_000,
  ...(ingestion ? { ingestion } : {}),
  recordHeartbeat: async () => {
    const data = {
      version: process.env.npm_package_version ?? '0.0.0',
      startedAt,
      lastBeatAt: new Date(),
    };
    await prisma.workerHeartbeat.upsert({
      where: { workerId },
      create: { workerId, ...data },
      update: data,
    });
  },
});

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  logger.info('sinal recebido', { signal });
  await worker.stop();
  await prisma.$disconnect();
  process.exit(exitCode);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await worker.start();
} catch (error) {
  logger.fatal('falha ao iniciar worker', { err: error });
  await shutdown('startup-failure', 1);
}
