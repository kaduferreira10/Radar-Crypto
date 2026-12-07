import { describe, expect, it } from 'vitest';
import type { PrismaClient } from './client.ts';
import { checkDatabaseHealth } from './health.ts';

function fakeClient(queryRaw: () => Promise<unknown>): PrismaClient {
  return { $queryRaw: queryRaw } as unknown as PrismaClient;
}

describe('checkDatabaseHealth (unitário)', () => {
  it('reporta "up" quando a consulta funciona', async () => {
    const health = await checkDatabaseHealth(fakeClient(async () => [{ '?column?': 1 }]));
    expect(health.status).toBe('up');
    expect(health.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('reporta "down" sem expor a mensagem de erro (pode conter credenciais)', async () => {
    const health = await checkDatabaseHealth(
      fakeClient(async () => {
        throw new TypeError('connect failed for postgresql://user:SENHA_SECRETA@host/db');
      }),
    );
    expect(health).toMatchObject({ status: 'down', error: 'TypeError' });
    expect(JSON.stringify(health)).not.toContain('SENHA_SECRETA');
  });
});
