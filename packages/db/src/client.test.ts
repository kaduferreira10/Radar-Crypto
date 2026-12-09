import { describe, expect, it } from 'vitest';
import { buildPoolConfig } from './client.ts';

const url = 'postgresql://u:p@localhost:5432/db';

describe('buildPoolConfig', () => {
  it('usa padrões seguros para pool e timeouts', () => {
    const config = buildPoolConfig({ databaseUrl: url });
    expect(config).toMatchObject({
      connectionString: url,
      max: 5,
      connectionTimeoutMillis: 10_000,
      application_name: 'cryptoradar',
      ssl: false,
    });
  });

  it('respeita o tamanho do pool configurado', () => {
    expect(buildPoolConfig({ databaseUrl: url, poolMax: 2 }).max).toBe(2);
  });

  it('identifica o processo pelo application_name', () => {
    expect(
      buildPoolConfig({ databaseUrl: url, applicationName: 'cryptoradar-worker' }),
    ).toMatchObject({ application_name: 'cryptoradar-worker' });
  });

  it('com verify-full carrega o CA e rejeita certificados não confiáveis', () => {
    const readPaths: string[] = [];
    const config = buildPoolConfig(
      { databaseUrl: url, ssl: { mode: 'verify-full', caPath: '/certs/supabase-ca.crt' } },
      {
        readFile: (path) => {
          readPaths.push(path);
          return '-----BEGIN CERTIFICATE-----fake-----END CERTIFICATE-----';
        },
      },
    );
    expect(readPaths).toEqual(['/certs/supabase-ca.crt']);
    expect(config.ssl).toEqual({
      ca: '-----BEGIN CERTIFICATE-----fake-----END CERTIFICATE-----',
      rejectUnauthorized: true,
    });
  });

  it('com verify-full aceita o CA como conteúdo, sem ler arquivo', () => {
    const config = buildPoolConfig(
      { databaseUrl: url, ssl: { mode: 'verify-full', ca: 'PEM' } },
      {
        readFile: () => {
          throw new Error('não deveria ler arquivo');
        },
      },
    );
    expect(config.ssl).toEqual({ ca: 'PEM', rejectUnauthorized: true });
  });

  it('falha de forma explícita se o arquivo CA não existir', () => {
    expect(() =>
      buildPoolConfig({
        databaseUrl: url,
        ssl: { mode: 'verify-full', caPath: '/caminho/inexistente/ca.crt' },
      }),
    ).toThrow(/ENOENT/);
  });
});
