import { fileURLToPath } from 'node:url';
import { config as loadDotenv } from 'dotenv';
import { defineConfig } from 'prisma/config';

// O Prisma 7 não carrega .env automaticamente. O .env fica na raiz do monorepo.
loadDotenv({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  // `prisma generate` não precisa de banco: a URL é opcional aqui. Comandos que
  // acessam o banco (migrate, db) falham com erro claro do Prisma se ela faltar.
  datasource: process.env.DATABASE_URL ? { url: process.env.DATABASE_URL } : {},
});
