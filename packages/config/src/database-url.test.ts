import { describe, expect, it } from 'vitest';
import { describeDatabaseUrl, isLocalDatabaseHost } from './database-url.ts';

describe('describeDatabaseUrl', () => {
  it('classifica conexão local', () => {
    const info = describeDatabaseUrl('postgresql://u:p@localhost:5432/cryptoradar_dev');
    expect(info).toMatchObject({ kind: 'local', port: 5432, database: 'cryptoradar_dev' });
  });

  it('classifica conexão direta do Supabase', () => {
    const info = describeDatabaseUrl(
      'postgresql://postgres:p@db.abcdefgh.supabase.co:5432/postgres',
    );
    expect(info.kind).toBe('supabase-direct');
  });

  it('classifica pooler do Supabase pela porta (sessão 5432, transação 6543)', () => {
    const base = 'postgresql://prisma.abcdefgh:p@aws-1-sa-east-1.pooler.supabase.com';
    expect(describeDatabaseUrl(`${base}:5432/postgres`).kind).toBe('supabase-session-pooler');
    expect(describeDatabaseUrl(`${base}:6543/postgres`).kind).toBe('supabase-transaction-pooler');
  });

  it('classifica outros hosts como remotos', () => {
    expect(describeDatabaseUrl('postgresql://u:p@db.example.com/x').kind).toBe('other-remote');
  });

  it('nunca inclui a senha nem valores de parâmetros', () => {
    const info = describeDatabaseUrl(
      'postgresql://prisma.ref:SENHA_SECRETA@db.ref.supabase.co:5432/postgres?sslmode=require&token=VALOR',
    );
    const serialized = JSON.stringify(info);
    expect(serialized).not.toContain('SENHA_SECRETA');
    expect(serialized).not.toContain('VALOR');
    expect(info.user).toBe('prisma.ref');
    expect(info.params).toEqual(['sslmode', 'token']);
  });
});

describe('isLocalDatabaseHost', () => {
  it.each(['localhost', '127.0.0.1', '::1', 'LOCALHOST'])('%s é local', (host) => {
    expect(isLocalDatabaseHost(host)).toBe(true);
  });

  it('host do Supabase não é local', () => {
    expect(isLocalDatabaseHost('db.abc.supabase.co')).toBe(false);
  });
});
