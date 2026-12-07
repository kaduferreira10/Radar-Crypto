import { config as loadDotenv } from 'dotenv';
import { defineConfig } from 'vitest/config';

// Testes de integração leem TEST_DATABASE_URL do .env (nunca usam o banco de dev).
loadDotenv({ quiet: true });

const sources = '{apps,packages}/*/src/**';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: [`${sources}/*.test.ts`, 'tests/**/*.test.ts'],
          exclude: ['**/*.integration.test.ts', '**/node_modules/**', 'apps/web/**'],
        },
      },
      {
        // Frontend: componentes React em jsdom, sempre com dados SINTÉTICOS rotulados.
        extends: 'apps/web/vite.config.ts',
        test: {
          name: 'web',
          root: 'apps/web',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          setupFiles: ['src/testing/setup.ts'],
        },
      },
      {
        test: {
          name: 'integration',
          environment: 'node',
          include: [`${sources}/*.integration.test.ts`],
          // Aplica as migrações no banco de teste local antes de qualquer teste.
          globalSetup: ['packages/db/src/testing/migrate-test-database.ts'],
          // Testes que tocam o banco rodam em sequência para evitar interferência.
          fileParallelism: false,
          testTimeout: 15_000,
        },
      },
    ],
  },
});
