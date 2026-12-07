import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describeDatabaseUrl } from '@cryptoradar/config';

/**
 * Global setup do projeto de testes de integração: aplica as migrações
 * versionadas no banco de TESTE local antes dos testes. Usa `migrate deploy`
 * (somente aplica migrações pendentes; nunca reseta nem apaga dados).
 */
export default function migrateTestDatabase(): void {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  if (!testDatabaseUrl) {
    throw new Error('TEST_DATABASE_URL não definida: veja docs/development.md');
  }
  // Trava de segurança: nunca migrar um banco remoto (ex.: Supabase) a partir dos testes.
  if (describeDatabaseUrl(testDatabaseUrl).kind !== 'local') {
    throw new Error('TEST_DATABASE_URL deve apontar para um PostgreSQL local');
  }
  const packageDir = fileURLToPath(new URL('../..', import.meta.url));
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: packageDir,
    stdio: 'pipe',
    // DIRECT_URL vazia: o prisma.config.ts usa a DATABASE_URL local (o dotenv não sobrescreve).
    env: { ...process.env, DATABASE_URL: testDatabaseUrl, DIRECT_URL: '' },
  });
}
