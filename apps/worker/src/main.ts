import { parseEnv, workerEnvSchema } from '@cryptoradar/config';
import { checkDatabaseHealth, createPrismaClient } from '@cryptoradar/db';
import { createLogger } from '@cryptoradar/logger';
import { createWorker } from './worker.ts';

const env = parseEnv(workerEnvSchema);
const logger = createLogger({ level: env.LOG_LEVEL, bindings: { service: 'worker' } });
const prisma = createPrismaClient({ databaseUrl: env.DATABASE_URL });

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
