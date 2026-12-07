/**
 * Diagnóstico SOMENTE LEITURA da conexão de execução (a mesma usada por API e worker).
 * Não cria, altera nem remove nada no banco. Nunca imprime senhas.
 *
 * Uso: pnpm db:check
 */
import { baseEnvSchema, describeDatabaseUrl, parseEnv } from '@cryptoradar/config';
import { createPrismaClient } from '../client.ts';
import { prismaOptionsFromEnv } from '../from-env.ts';

const print = (line: string) => process.stdout.write(`${line}\n`);

const env = parseEnv(baseEnvSchema);
const target = describeDatabaseUrl(env.DATABASE_URL);
print(`Destino: ${target.kind} — ${target.host}:${target.port}/${target.database}`);
print(
  `Usuário: ${target.user} | SSL: ${env.DATABASE_SSL_MODE} | Pool máx.: ${env.DATABASE_POOL_MAX}`,
);

const client = createPrismaClient(prismaOptionsFromEnv(env, 'cryptoradar-db-check'));
try {
  const [info] = await client.$queryRaw<
    { version: string; current_user: string; database: string; ssl: boolean | null }[]
  >`SELECT version() AS version,
           current_user AS current_user,
           current_database() AS database,
           (SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()) AS ssl`;
  print('Conexão: OK');
  print(`PostgreSQL: ${info?.version.split(',')[0] ?? '?'}`);
  print(
    `Usuário efetivo: ${info?.current_user} | Banco: ${info?.database} | SSL ativo: ${info?.ssl}`,
  );
  if (target.kind !== 'local' && info?.ssl !== true) {
    print('ATENÇÃO: conexão remota sem SSL ativo.');
    process.exitCode = 1;
  }
} catch (error) {
  // Mensagem do driver pode conter o host, mas não a senha (o pg não a inclui em erros).
  print(`Conexão: FALHOU — ${error instanceof Error ? error.message.split('\n').at(-1) : error}`);
  process.exitCode = 1;
} finally {
  await client.$disconnect();
}
