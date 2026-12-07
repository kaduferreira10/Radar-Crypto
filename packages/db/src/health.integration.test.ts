import { afterAll, describe, expect, it } from 'vitest';
import { describeDatabaseUrl } from '@cryptoradar/config';
import { createPrismaClient } from './client.ts';
import { checkDatabaseHealth } from './health.ts';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl) {
  throw new Error('TEST_DATABASE_URL não definida: veja docs/development.md');
}
// Trava de segurança: testes de integração nunca rodam contra bancos remotos (ex.: Supabase).
if (describeDatabaseUrl(testDatabaseUrl).kind !== 'local') {
  throw new Error('TEST_DATABASE_URL deve apontar para um PostgreSQL local');
}

describe('checkDatabaseHealth (PostgreSQL real)', () => {
  const client = createPrismaClient({ databaseUrl: testDatabaseUrl });
  afterAll(() => client.$disconnect());

  it('retorna "up" com banco acessível', async () => {
    const health = await checkDatabaseHealth(client);
    expect(health.status).toBe('up');
  });

  it('confirma que o banco de teste é PostgreSQL', async () => {
    const rows = await client.$queryRaw<{ version: string }[]>`SELECT version()`;
    expect(rows[0]?.version).toMatch(/^PostgreSQL/);
  });

  it('retorna "down" sem lançar exceção quando o banco é inacessível', async () => {
    const unreachable = createPrismaClient({
      databaseUrl: 'postgresql://nobody:wrong@127.0.0.1:1/none',
    });
    const health = await checkDatabaseHealth(unreachable);
    expect(health.status).toBe('down');
    await unreachable.$disconnect();
  });
});
