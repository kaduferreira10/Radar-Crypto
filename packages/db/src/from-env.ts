import type { BaseEnv } from '@cryptoradar/config';
import type { CreatePrismaClientOptions, DatabaseSslOptions } from './client.ts';

/** Converte as variáveis de ambiente validadas em opções do client. */
export function prismaOptionsFromEnv(
  env: BaseEnv,
  applicationName: string,
): CreatePrismaClientOptions {
  return {
    databaseUrl: env.DATABASE_URL,
    applicationName,
    poolMax: env.DATABASE_POOL_MAX,
    ssl: sslFromEnv(env),
  };
}

function sslFromEnv(env: BaseEnv): DatabaseSslOptions {
  if (env.DATABASE_SSL_MODE !== 'verify-full') return { mode: 'disable' };
  if (env.DATABASE_SSL_CA) return { mode: 'verify-full', ca: env.DATABASE_SSL_CA };
  if (env.DATABASE_SSL_CA_PATH) return { mode: 'verify-full', caPath: env.DATABASE_SSL_CA_PATH };
  // O schema de ambiente já recusa verify-full sem certificado; isto é só defesa.
  throw new Error('DATABASE_SSL_MODE=verify-full exige DATABASE_SSL_CA_PATH ou DATABASE_SSL_CA');
}
