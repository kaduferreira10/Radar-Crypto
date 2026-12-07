import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => readFileSync(`${root}/${path}`, 'utf8');

/** Arquivos que entrariam num commit: versionados + não ignorados. Nunca inclui o .env. */
function committableFiles(): string[] {
  const output = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
  });
  return output.split('\n').filter((file) => file && !file.endsWith('pnpm-lock.yaml'));
}

/** Extrai a senha de URLs postgres(ql)://usuario:senha@host. */
function passwordsInPostgresUrls(text: string): { password: string; host: string }[] {
  const pattern = /postgres(?:ql)?:\/\/[^:\s/@]+:([^@\s]+)@([^:/\s?]+)/g;
  return [...text.matchAll(pattern)].map((match) => ({
    password: match[1] ?? '',
    host: match[2] ?? '',
  }));
}

describe('higiene do repositório (segredos)', () => {
  it('.gitignore protege .env, variantes e certificados', () => {
    const ignored = execFileSync(
      'git',
      ['check-ignore', '.env', '.env.local', '.env.production', 'certs/ca.crt', 'x.pem'],
      { cwd: root, encoding: 'utf8' },
    )
      .trim()
      .split('\n');
    expect(ignored).toEqual(['.env', '.env.local', '.env.production', 'certs/ca.crt', 'x.pem']);
  });

  it('.env.example só contém placeholders para bancos remotos', () => {
    for (const { password, host } of passwordsInPostgresUrls(read('.env.example'))) {
      const isLocal = host === 'localhost' || host === '127.0.0.1';
      if (!isLocal) expect(password, `senha real para ${host}?`).toMatch(/^\[.+\]$/);
    }
  });

  it('nenhum arquivo versionável contém credenciais de banco remoto', () => {
    const offenders: string[] = [];
    for (const file of committableFiles()) {
      let content: string;
      try {
        content = read(file);
      } catch {
        continue;
      }
      for (const { password, host } of passwordsInPostgresUrls(content)) {
        const isLocalOrExample =
          ['localhost', '127.0.0.1'].includes(host) ||
          /^\[.+\]$/.test(password) ||
          /^\[.+\]$/.test(host) ||
          ['p', 'wrong', 'y', 'senha', 'SENHA_SECRETA', 'secret'].includes(password);
        if (!isLocalOrExample) offenders.push(`${file} (${host})`);
      }
      if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(content))
        offenders.push(`${file} (chave privada)`);
    }
    expect(offenders).toEqual([]);
  });
});
