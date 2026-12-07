import { describe, expect, it } from 'vitest';
import {
  CliDatabaseUrlError,
  resolveCliDatabaseUrl as resolveWithFs,
  withMigrationsSchema,
} from './cli-url.ts';

// O CA de exemplo "existe" para os testes; casos específicos sobrescrevem.
const resolveCliDatabaseUrl = (env: Record<string, string | undefined>) =>
  resolveWithFs(env, { fileExists: () => true });

const remote =
  'postgresql://prisma.ref:SENHA_SECRETA@aws-1-sa-east-1.pooler.supabase.com:5432/postgres';
const secureParams = '?sslmode=require&sslcert=/etc/cryptoradar/ca.crt&sslaccept=strict';
const local = 'postgresql://u:p@localhost:5432/cryptoradar_dev';

describe('resolveCliDatabaseUrl', () => {
  it('usa DIRECT_URL remota com SSL verificado', () => {
    const url = `${remote}${secureParams}`;
    expect(resolveCliDatabaseUrl({ DIRECT_URL: url, DATABASE_URL: local })).toBe(
      `${url}&schema=cryptoradar`,
    );
  });

  it('em desenvolvimento local usa DATABASE_URL', () => {
    expect(resolveCliDatabaseUrl({ DATABASE_URL: local })).toBe(`${local}?schema=cryptoradar`);
  });

  it('sem nenhuma URL retorna undefined (permite prisma generate)', () => {
    expect(resolveCliDatabaseUrl({})).toBeUndefined();
  });

  it('não usa DATABASE_URL remota como fallback (exige DIRECT_URL explícita)', () => {
    expect(resolveCliDatabaseUrl({ DATABASE_URL: remote })).toBeUndefined();
  });

  it('rejeita DIRECT_URL no pooler em modo transação', () => {
    const url = remote.replace(':5432', ':6543') + secureParams;
    expect(() => resolveCliDatabaseUrl({ DIRECT_URL: url })).toThrow(/porta 6543/);
  });

  it('rejeita DIRECT_URL remota sem sslaccept=strict (engine aceitaria CA inválida)', () => {
    const url = `${remote}?sslmode=require&sslcert=/etc/ca.crt`;
    expect(() => resolveCliDatabaseUrl({ DIRECT_URL: url })).toThrow(/sslaccept=strict/);
  });

  it('rejeita DIRECT_URL remota sem nenhum parâmetro de SSL', () => {
    expect(() => resolveCliDatabaseUrl({ DIRECT_URL: remote })).toThrow(CliDatabaseUrlError);
  });

  it('mensagens de erro não expõem a senha', () => {
    try {
      resolveCliDatabaseUrl({ DIRECT_URL: remote });
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).not.toContain('SENHA_SECRETA');
    }
  });

  it('rejeita sslrootcert (ignorado pelo schema engine)', () => {
    const url = `${remote}${secureParams}&sslrootcert=/etc/ca.crt`;
    expect(() => resolveCliDatabaseUrl({ DIRECT_URL: url })).toThrow(/sslrootcert/);
  });

  it('exige sslcert absoluto', () => {
    const url = `${remote}?sslmode=require&sslcert=certs/ca.crt&sslaccept=strict`;
    expect(() => resolveCliDatabaseUrl({ DIRECT_URL: url })).toThrow(/caminho absoluto/);
  });

  it('exige que o arquivo CA exista', () => {
    const url = `${remote}${secureParams}`;
    expect(() => resolveWithFs({ DIRECT_URL: url }, { fileExists: () => false })).toThrow(
      /não encontrado/,
    );
  });

  it('rejeita sslaccept diferente de strict (inclusive variações de caixa)', () => {
    const url = `${remote}?sslmode=require&sslcert=/etc/ca.crt&sslaccept=Strict`;
    expect(() => resolveCliDatabaseUrl({ DIRECT_URL: url })).toThrow(/sslaccept=strict/);
  });
});

describe('withMigrationsSchema', () => {
  it('acrescenta schema=cryptoradar sem re-codificar a URL', () => {
    const url = 'postgresql://u:SENHA_SECRETA@h:5432/db?sslcert=/abs/ca.crt';
    expect(withMigrationsSchema(url, 'X')).toBe(`${url}&schema=cryptoradar`);
    expect(withMigrationsSchema('postgresql://u:p@h/db', 'X')).toBe(
      'postgresql://u:p@h/db?schema=cryptoradar',
    );
  });

  it('mantém se já for cryptoradar e rejeita outro schema (ex.: public)', () => {
    const ok = 'postgresql://u:p@h/db?schema=cryptoradar';
    expect(withMigrationsSchema(ok, 'X')).toBe(ok);
    expect(() => withMigrationsSchema('postgresql://u:p@h/db?schema=public', 'DIRECT_URL')).toThrow(
      CliDatabaseUrlError,
    );
  });
});
