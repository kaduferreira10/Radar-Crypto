import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';

export type { PrismaClient };

export interface CreatePrismaClientOptions {
  /** URL de conexão PostgreSQL (direta, não via pooler, para worker e migrações). */
  databaseUrl: string;
}

/**
 * Cria um PrismaClient com o driver adapter `pg` (obrigatório no Prisma 7).
 * Processos de longa duração (API, worker) devem criar uma única instância.
 */
export function createPrismaClient({ databaseUrl }: CreatePrismaClientOptions): PrismaClient {
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  return new PrismaClient({ adapter });
}
