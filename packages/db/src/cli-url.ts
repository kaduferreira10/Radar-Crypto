import { existsSync } from 'node:fs';
import { isAbsolute } from 'node:path';

/**
 * Regras da URL usada pela CLI do Prisma (migrate, db, studio).
 *
 * A CLI usa o schema engine nativo do Prisma (o `prisma.config.ts` 7.10.1 não aceita
 * driver adapter), cujos parâmetros de SSL diferem do driver `pg` usado em execução.
 * Validado empiricamente com o engine 7.10.1 e PostgreSQL com CA de teste:
 * - `sslcert=<CA>` + `sslaccept=strict`: valida cadeia e hostname (CA errada/host divergente: recusa);
 * - sem `sslaccept`: ACEITA CA não confiável;  só `sslmode=require`: não verifica nada;
 * - `sslrootcert` não é reconhecido pelo engine e é descartado silenciosamente.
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
export interface CliUrlDependencies {
  fileExists?: (path: string) => boolean;
}

export function assertSecureCliUrl(
  url: string,
  variable: string,
  deps: CliUrlDependencies = {},
): void {
  const fileExists = deps.fileExists ?? existsSync;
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

  if (params.has('sslrootcert')) {
    throw new CliDatabaseUrlError(
      `${variable}: remova sslrootcert — o schema engine do Prisma o ignora. Use sslcert para o CA.`,
    );
  }

  const sslcert = params.get('sslcert') ?? '';
  if (!isAbsolute(sslcert)) {
    throw new CliDatabaseUrlError(`${variable}: sslcert deve ser um caminho absoluto`);
  }
  if (!fileExists(sslcert)) {
    throw new CliDatabaseUrlError(`${variable}: arquivo CA de sslcert não encontrado`);
  }
}

/** Schema PostgreSQL do CryptoK (proposta 0001, aprovada); o nome técnico não muda com a marca. */
export const DATABASE_SCHEMA = 'cryptoradar';

/**
 * Garante `schema=cryptoradar` na URL da CLI. O Prisma 7.10.1 cria a tabela
 * `_prisma_migrations` no schema desse parâmetro (padrão `public`, exposto pelo
 * Data API do Supabase) e não oferece opção no prisma.config.ts para mudá-lo.
 * O parâmetro é acrescentado como texto para não re-codificar senha ou sslcert.
 */
export function withMigrationsSchema(url: string, variable: string): string {
  const current = parse(url).searchParams.get('schema');
  if (current === DATABASE_SCHEMA) return url;
  if (current !== null) {
    throw new CliDatabaseUrlError(
      `${variable}: parâmetro schema deve ser "${DATABASE_SCHEMA}" (ou ausente)`,
    );
  }
  return `${url}${url.includes('?') ? '&' : '?'}schema=${DATABASE_SCHEMA}`;
}

/**
 * Escolhe a URL da CLI: DIRECT_URL; ou, em desenvolvimento local, DATABASE_URL.
 * Em ambos os casos com `schema=cryptoradar` garantido.
 * Retorna undefined quando não há URL (ex.: `prisma generate` em um clone novo).
 */
export function resolveCliDatabaseUrl(
  env: Record<string, string | undefined>,
  deps: CliUrlDependencies = {},
): string | undefined {
  if (env.DIRECT_URL) {
    assertSecureCliUrl(env.DIRECT_URL, 'DIRECT_URL', deps);
    return withMigrationsSchema(env.DIRECT_URL, 'DIRECT_URL');
  }
  const fallback = env.DATABASE_URL;
  if (!fallback) return undefined;
  const host = parse(fallback).hostname.toLowerCase();
  // DATABASE_URL remota usa o SSL do driver `pg` (DATABASE_SSL_*), não o da CLI:
  // para bancos remotos a CLI exige DIRECT_URL explícita.
  return LOCAL_HOSTS.has(host) ? withMigrationsSchema(fallback, 'DATABASE_URL') : undefined;
}
