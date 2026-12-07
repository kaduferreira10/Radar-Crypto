import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { defineConfig } from 'prisma/config';
import { resolveCliDatabaseUrl } from './src/cli-url.ts';

// O Prisma 7 não carrega .env automaticamente. O .env fica na raiz do monorepo.
loadDotenv({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

// A CLI (migrate, db, studio) usa DIRECT_URL (direta ou pooler em modo sessão, com SSL
// verificado) ou, em desenvolvimento local, DATABASE_URL. Regras em src/cli-url.ts.
const cliDatabaseUrl = resolveCliDatabaseUrl(process.env);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: cliDatabaseUrl ? { url: cliDatabaseUrl } : {},
});
