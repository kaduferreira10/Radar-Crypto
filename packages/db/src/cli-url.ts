/**
 * Regras da URL usada pela CLI do Prisma (migrate, db, studio).
 *
 * A CLI usa o schema engine do Prisma, cujos parâmetros de SSL diferem do driver `pg`
 * usado em execução. Validado empiricamente (Prisma 7.10.1): sem `sslaccept=strict`, o
 * engine ACEITA certificados de uma CA não confiável. Por isso, para bancos remotos,
 * `sslmode=require` + `sslcert=<CA>` + `sslaccept=strict` são obrigatórios.
 */
export class CliDatabaseUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CliDatabaseUrlError';
  }
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function parse(url: string): URL {
  try {
    return new URL(url);
  } catch {
    throw new CliDatabaseUrlError('URL de banco inválida para a CLI do Prisma');
  }
}

export function isTransactionPoolerUrl(url: string): boolean {
  return parse(url).port === '6543';
}

/** Valida uma URL remota para a CLI. Lança erro descritivo (sem expor credenciais). */
export function assertSecureCliUrl(url: string, variable: string): void {
  const parsed = parse(url);
  if (LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) return;

  if (parsed.port === '6543') {
    throw new CliDatabaseUrlError(
      `${variable} aponta para o pooler em modo transação (porta 6543). ` +
        'Use a conexão direta ou o pooler em modo sessão (porta 5432).',
    );
  }

  const params = parsed.searchParams;
  const missing: string[] = [];
  if (params.get('sslmode') !== 'require') missing.push('sslmode=require');
  if (!params.get('sslcert')) missing.push('sslcert=<caminho absoluto do CA>');
  if (params.get('sslaccept') !== 'strict') missing.push('sslaccept=strict');
  if (missing.length > 0) {
    throw new CliDatabaseUrlError(
      `${variable} remota exige SSL verificado. Adicione: ${missing.join(', ')}. ` +
        'Veja docs/database.md.',
    );
  }
}

/**
 * Escolhe a URL da CLI: DIRECT_URL; ou, em desenvolvimento local, DATABASE_URL.
 * Retorna undefined quando não há URL (ex.: `prisma generate` em um clone novo).
 */
export function resolveCliDatabaseUrl(env: Record<string, string | undefined>): string | undefined {
  if (env.DIRECT_URL) {
    assertSecureCliUrl(env.DIRECT_URL, 'DIRECT_URL');
    return env.DIRECT_URL;
  }
  const fallback = env.DATABASE_URL;
  if (!fallback) return undefined;
  const host = parse(fallback).hostname.toLowerCase();
  // DATABASE_URL remota usa o SSL do driver `pg` (DATABASE_SSL_*), não o da CLI:
  // para bancos remotos a CLI exige DIRECT_URL explícita.
  return LOCAL_HOSTS.has(host) ? fallback : undefined;
}
