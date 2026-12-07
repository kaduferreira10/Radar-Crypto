import { describeDatabaseUrl, parseEnv, workerEnvSchema } from '@cryptoradar/config';
import { checkDatabaseHealth, createPrismaClient, prismaOptionsFromEnv } from '@cryptoradar/db';
import { createLogger } from '@cryptoradar/logger';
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

const worker = createWorker({
  logger,
  checkDatabase: () => checkDatabaseHealth(prisma),
  heartbeatIntervalMs: 60_000,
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
