import type { PrismaClient } from './client.ts';

export type DatabaseHealth =
  { status: 'up'; latencyMs: number } | { status: 'down'; latencyMs: number; error: string };

/** Verifica a conectividade com o banco executando `SELECT 1`. Nunca lança exceção. */
export async function checkDatabaseHealth(client: PrismaClient): Promise<DatabaseHealth> {
  const startedAt = performance.now();
  try {
    await client.$queryRaw`SELECT 1`;
    return { status: 'up', latencyMs: Math.round(performance.now() - startedAt) };
  } catch (error) {
    return {
      status: 'down',
      latencyMs: Math.round(performance.now() - startedAt),
      error: error instanceof Error ? error.name : 'UnknownError',
    };
  }
}
