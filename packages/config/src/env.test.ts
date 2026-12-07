import { describe, expect, it } from 'vitest';
import { apiEnvSchema, baseEnvSchema, EnvValidationError, parseEnv } from './env.ts';

const validUrl = 'postgresql://user:secret@localhost:5432/db';

describe('parseEnv', () => {
  it('aplica valores padrão', () => {
    const env = parseEnv(baseEnvSchema, { DATABASE_URL: validUrl });
    expect(env).toEqual({
      NODE_ENV: 'development',
      LOG_LEVEL: 'info',
      DATABASE_URL: validUrl,
      DATABASE_POOL_MAX: 5,
      DATABASE_SSL_MODE: 'disable',
    });
  });

  it('converte API_PORT para número', () => {
    const env = parseEnv(apiEnvSchema, { DATABASE_URL: validUrl, API_PORT: '8080' });
    expect(env.API_PORT).toBe(8080);
  });

  it('rejeita DATABASE_URL ausente', () => {
    expect(() => parseEnv(baseEnvSchema, {})).toThrow(EnvValidationError);
  });

  it('rejeita URL que não é PostgreSQL', () => {
    expect(() => parseEnv(baseEnvSchema, { DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      /PostgreSQL/,
    );
  });

  it('não vaza valores de variáveis na mensagem de erro', () => {
    try {
      parseEnv(apiEnvSchema, { DATABASE_URL: validUrl, API_PORT: 'senha-super-secreta' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError);
      expect((error as Error).message).not.toContain('senha-super-secreta');
      expect((error as EnvValidationError).issues[0]).toMatch(/^API_PORT:/);
    }
  });
});

describe('segurança da conexão com o banco', () => {
  const supabaseUrl = 'postgresql://prisma.ref:p@aws-1-sa-east-1.pooler.supabase.com:5432/postgres';

  it('rejeita banco remoto sem verificação de certificado', () => {
    expect(() => parseEnv(baseEnvSchema, { DATABASE_URL: supabaseUrl })).toThrow(
      /DATABASE_SSL_MODE: Bancos remotos exigem DATABASE_SSL_MODE=verify-full/,
    );
  });

  it('exige o certificado CA quando verify-full', () => {
    expect(() =>
      parseEnv(baseEnvSchema, { DATABASE_URL: supabaseUrl, DATABASE_SSL_MODE: 'verify-full' }),
    ).toThrow(/DATABASE_SSL_CA_PATH/);
  });

  it('aceita Supabase com verify-full e certificado CA', () => {
    const env = parseEnv(baseEnvSchema, {
      DATABASE_URL: supabaseUrl,
      DATABASE_SSL_MODE: 'verify-full',
      DATABASE_SSL_CA_PATH: '/etc/cryptoradar/supabase-ca.crt',
    });
    expect(env.DATABASE_SSL_MODE).toBe('verify-full');
  });

  it('rejeita parâmetros de SSL na URL (conflitariam com a configuração explícita)', () => {
    expect(() =>
      parseEnv(baseEnvSchema, {
        DATABASE_URL: `${supabaseUrl}?sslmode=require`,
        DATABASE_SSL_MODE: 'verify-full',
        DATABASE_SSL_CA_PATH: '/x.crt',
      }),
    ).toThrow(/Remova sslmode da URL/);
  });

  it('limita o tamanho do pool', () => {
    expect(() =>
      parseEnv(baseEnvSchema, { DATABASE_URL: validUrl, DATABASE_POOL_MAX: '500' }),
    ).toThrow(/DATABASE_POOL_MAX/);
  });

  it('aplica as mesmas regras ao schema da API', () => {
    expect(() => parseEnv(apiEnvSchema, { DATABASE_URL: supabaseUrl })).toThrow(/verify-full/);
  });

  it.each([
    'sslnegotiation=direct',
    'SSLMODE=require',
    'uselibpqcompat=true',
    'sslrootcert=/x.crt',
  ])('rejeita %s na URL (descartaria a CA no driver pg)', (param) => {
    expect(() =>
      parseEnv(baseEnvSchema, {
        DATABASE_URL: `${supabaseUrl}?${param}`,
        DATABASE_SSL_MODE: 'verify-full',
        DATABASE_SSL_CA_PATH: '/etc/cryptoradar/ca.crt',
      }),
    ).toThrow(/Remova .* da URL/);
  });

  it('exige caminho absoluto para o certificado CA', () => {
    expect(() =>
      parseEnv(baseEnvSchema, {
        DATABASE_URL: supabaseUrl,
        DATABASE_SSL_MODE: 'verify-full',
        DATABASE_SSL_CA_PATH: 'certs/ca.crt',
      }),
    ).toThrow(/DATABASE_SSL_CA_PATH: Deve ser um caminho absoluto/);
  });
});
