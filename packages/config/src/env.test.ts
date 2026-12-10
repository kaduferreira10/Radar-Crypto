import { describe, expect, it } from 'vitest';
import {
  apiEnvSchema,
  baseEnvSchema,
  EnvValidationError,
  parseEnv,
  workerEnvSchema,
} from './env.ts';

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

describe('workerEnvSchema (ingestão)', () => {
  const local = { DATABASE_URL: 'postgresql://user:SENHA_SECRETA@localhost:5432/db' };

  it('usa padrões seguros: ingestão ligada, Futures desligado, limite 500 MB', () => {
    const env = parseEnv(workerEnvSchema, local);
    expect(env.INGESTION_ENABLED).toBe(true);
    expect(env.BINANCE_FUTURES_ENABLED).toBe(false);
    expect(env.DATABASE_SIZE_LIMIT_MB).toBe(500);
    expect(env.INGESTION_SYMBOLS).toBeUndefined();
  });

  it('aceita lista de símbolos em desenvolvimento', () => {
    const env = parseEnv(workerEnvSchema, { ...local, INGESTION_SYMBOLS: 'BTCUSDT, ETHUSDT' });
    expect(env.INGESTION_SYMBOLS).toEqual(['BTCUSDT', 'ETHUSDT']);
  });

  it('recusa lista de símbolos em produção e símbolos malformados', () => {
    expect(() =>
      parseEnv(workerEnvSchema, { ...local, NODE_ENV: 'production', INGESTION_SYMBOLS: 'BTCUSDT' }),
    ).toThrow(EnvValidationError);
    expect(() => parseEnv(workerEnvSchema, { ...local, INGESTION_SYMBOLS: 'btc-usdt' })).toThrow(
      EnvValidationError,
    );
  });

  it('recusa valores booleanos ambíguos', () => {
    expect(() => parseEnv(workerEnvSchema, { ...local, BINANCE_FUTURES_ENABLED: 'yes' })).toThrow(
      EnvValidationError,
    );
  });
});

describe('apiEnvSchema (CORS)', () => {
  const local = { DATABASE_URL: 'postgresql://user:SENHA_SECRETA@localhost:5432/db' };
  it('aceita lista de origens e recusa caminho ou valor que não é URL', () => {
    expect(
      parseEnv(apiEnvSchema, {
        ...local,
        API_CORS_ORIGINS: 'http://localhost:5173, https://radar.example',
      }).API_CORS_ORIGINS,
    ).toEqual(['http://localhost:5173', 'https://radar.example']);
    expect(() =>
      parseEnv(apiEnvSchema, { ...local, API_CORS_ORIGINS: 'https://radar.example/app' }),
    ).toThrow(EnvValidationError);
    expect(() => parseEnv(apiEnvSchema, { ...local, API_CORS_ORIGINS: '*' })).toThrow(
      EnvValidationError,
    );
    expect(parseEnv(apiEnvSchema, local).API_CORS_ORIGINS).toBeUndefined();
  });
});

describe('apiEnvSchema (hospedagem)', () => {
  const supabaseUrl =
    'postgresql://prisma.ref:secret@aws-0-us-east-1.pooler.supabase.com:5432/postgres';
  const pem = '-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----';

  it('usa PORT da hospedagem quando API_PORT não existe', () => {
    expect(parseEnv(apiEnvSchema, { DATABASE_URL: validUrl, PORT: '8080' }).API_PORT).toBe(8080);
    expect(
      parseEnv(apiEnvSchema, { DATABASE_URL: validUrl, PORT: '8080', API_PORT: '3001' }).API_PORT,
    ).toBe(3001);
    expect(parseEnv(apiEnvSchema, { DATABASE_URL: validUrl }).API_PORT).toBe(3000);
  });

  it('aceita o certificado do banco como conteúdo, com \\n escrito', () => {
    const env = parseEnv(apiEnvSchema, {
      DATABASE_URL: supabaseUrl,
      DATABASE_SSL_MODE: 'verify-full',
      DATABASE_SSL_CA: pem.replace(/\n/g, '\\n'),
    });
    expect(env.DATABASE_SSL_CA).toBe(pem);
  });

  it('recusa certificado que não é PEM e o uso de arquivo e conteúdo juntos', () => {
    expect(() =>
      parseEnv(apiEnvSchema, {
        DATABASE_URL: supabaseUrl,
        DATABASE_SSL_MODE: 'verify-full',
        DATABASE_SSL_CA: 'qualquer coisa',
      }),
    ).toThrow(/PEM/);
    expect(() =>
      parseEnv(apiEnvSchema, {
        DATABASE_URL: supabaseUrl,
        DATABASE_SSL_MODE: 'verify-full',
        DATABASE_SSL_CA: pem,
        DATABASE_SSL_CA_PATH: '/certs/ca.crt',
      }),
    ).toThrow(/não as duas/);
  });

  it('limite de requisições: padrão 120/min, 0 desliga', () => {
    expect(parseEnv(apiEnvSchema, { DATABASE_URL: validUrl }).API_RATE_LIMIT_PER_MINUTE).toBe(120);
    expect(
      parseEnv(apiEnvSchema, { DATABASE_URL: validUrl, API_RATE_LIMIT_PER_MINUTE: '0' })
        .API_RATE_LIMIT_PER_MINUTE,
    ).toBe(0);
  });

  it('valida o nome do cabeçalho de IP e a pasta do site', () => {
    expect(
      parseEnv(apiEnvSchema, { DATABASE_URL: validUrl, CLIENT_IP_HEADER: 'X-Real-IP' })
        .CLIENT_IP_HEADER,
    ).toBe('x-real-ip');
    expect(() =>
      parseEnv(apiEnvSchema, { DATABASE_URL: validUrl, CLIENT_IP_HEADER: 'x real ip' }),
    ).toThrow(EnvValidationError);
    expect(() =>
      parseEnv(apiEnvSchema, { DATABASE_URL: validUrl, WEB_DIST_DIR: 'apps/web/dist' }),
    ).toThrow(/absoluto/);
  });
});
