import type { BaseEnv } from '@cryptoradar/config';
import type { CreatePrismaClientOptions } from './client.ts';

/** Converte as variáveis de ambiente validadas em opções do client. */
export function prismaOptionsFromEnv(
  env: BaseEnv,
  applicationName: string,
): CreatePrismaClientOptions {
  return {
    databaseUrl: env.DATABASE_URL,
    applicationName,
    poolMax: env.DATABASE_POOL_MAX,
    ssl:
      env.DATABASE_SSL_MODE === 'verify-full' && env.DATABASE_SSL_CA_PATH
        ? { mode: 'verify-full', caPath: env.DATABASE_SSL_CA_PATH }
        : { mode: 'disable' },
  };
}
