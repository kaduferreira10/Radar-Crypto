import { describe, expect, it } from 'vitest';
import { apiEnvSchema, baseEnvSchema, EnvValidationError, parseEnv } from './env.ts';

const validUrl = 'postgresql://user:secret@localhost:5432/db';

describe('parseEnv', () => {
  it('aplica valores padrão', () => {
    const env = parseEnv(baseEnvSchema, { DATABASE_URL: validUrl });
    expect(env).toEqual({ NODE_ENV: 'development', LOG_LEVEL: 'info', DATABASE_URL: validUrl });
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
