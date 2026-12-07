import { describe, expect, it } from 'vitest';
import { CliDatabaseUrlError, resolveCliDatabaseUrl } from './cli-url.ts';

const remote =
  'postgresql://prisma.ref:SENHA_SECRETA@aws-1-sa-east-1.pooler.supabase.com:5432/postgres';
const secureParams = '?sslmode=require&sslcert=/etc/cryptoradar/ca.crt&sslaccept=strict';
const local = 'postgresql://u:p@localhost:5432/cryptoradar_dev';

describe('resolveCliDatabaseUrl', () => {
  it('usa DIRECT_URL remota com SSL verificado', () => {
    const url = `${remote}${secureParams}`;
    expect(resolveCliDatabaseUrl({ DIRECT_URL: url, DATABASE_URL: local })).toBe(url);
  });

  it('em desenvolvimento local usa DATABASE_URL', () => {
    expect(resolveCliDatabaseUrl({ DATABASE_URL: local })).toBe(local);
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
});
