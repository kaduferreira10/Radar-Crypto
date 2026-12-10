import { readFileSync } from 'node:fs';
import type { PoolConfig } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';

export type { PrismaClient };

export type DatabaseSslOptions =
  | { mode: 'disable' }
  | {
      /** Valida a cadeia do certificado contra o CA informado e o hostname do servidor. */
      mode: 'verify-full';
      /** Caminho do certificado CA (ex.: prod-ca-2021.crt do Supabase). */
      caPath: string;
    }
  | {
      mode: 'verify-full';
      /** Conteúdo PEM do certificado CA (hospedagens sem arquivos, ex.: Railway). */
      ca: string;
    };

export interface CreatePrismaClientOptions {
  databaseUrl: string;
  /** Máximo de conexões do pool por processo (padrão 5). */
  poolMax?: number;
  /** Identifica o processo em pg_stat_activity e nos relatórios do Supabase. */
  applicationName?: string;
  ssl?: DatabaseSslOptions;
}

export interface BuildPoolConfigDependencies {
  readFile?: (path: string) => string;
}

/**
 * Monta a configuração do pool `pg`. O SSL é sempre explícito: com `verify-full`,
 * conexões com certificado inválido ou hostname divergente são recusadas.
 */
export function buildPoolConfig(
  options: CreatePrismaClientOptions,
  deps: BuildPoolConfigDependencies = {},
): PoolConfig {
  const readFile = deps.readFile ?? ((path: string) => readFileSync(path, 'utf8'));
  const ssl = options.ssl ?? { mode: 'disable' };

  return {
    connectionString: options.databaseUrl,
    max: options.poolMax ?? 5,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    application_name: options.applicationName ?? 'cryptoradar',
    ssl:
      ssl.mode === 'verify-full'
        ? { ca: 'ca' in ssl ? ssl.ca : readFile(ssl.caPath), rejectUnauthorized: true }
        : false,
  };
}

/**
 * Prazos das transações interativas. O padrão do Prisma (5 s) é curto quando o
 * banco fica em outro continente (worker em Amsterdã, Supabase em us-east-1:
 * centenas de ms por consulta). Ao estourar, a transação é desfeita no meio e as
 * consultas seguintes falham (ex.: violação de FK ao gravar o universo).
 */
export const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 30_000 } as const;

/**
 * Cria um PrismaClient com o driver adapter `pg` (obrigatório no Prisma 7).
 * Processos de longa duração (API, worker) devem criar uma única instância.
 */
export function createPrismaClient(options: CreatePrismaClientOptions): PrismaClient {
  const adapter = new PrismaPg(buildPoolConfig(options));
  return new PrismaClient({ adapter, transactionOptions: TRANSACTION_OPTIONS });
}
