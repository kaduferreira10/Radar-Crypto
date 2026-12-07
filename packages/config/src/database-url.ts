/**
 * Classificação de URLs PostgreSQL, sem nunca expor credenciais.
 *
 * Tipos de conexão do Supabase (docs oficiais, "Connect to your database"):
 * - direta:            db.<ref>.supabase.co:5432            (IPv6; IPv4 só com add-on)
 * - pooler sessão:     aws-<n>-<região>.pooler.supabase.com:5432  (IPv4)
 * - pooler transação:  aws-<n>-<região>.pooler.supabase.com:6543  (IPv4; sem prepared statements)
 */
export type DatabaseConnectionKind =
  | 'local'
  | 'supabase-direct'
  | 'supabase-session-pooler'
  | 'supabase-transaction-pooler'
  | 'other-remote';

export interface DatabaseUrlInfo {
  kind: DatabaseConnectionKind;
  host: string;
  port: number;
  database: string;
  /** Usuário sem a senha. No pooler o formato é `<usuario>.<project-ref>`. */
  user: string;
  /** Nomes (não valores) dos parâmetros de query presentes na URL. */
  params: string[];
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function isLocalDatabaseHost(host: string): boolean {
  return LOCAL_HOSTS.has(host.toLowerCase());
}

export function describeDatabaseUrl(databaseUrl: string): DatabaseUrlInfo {
  const url = new URL(databaseUrl);
  const host = url.hostname.toLowerCase();
  const port = url.port ? Number(url.port) : 5432;

  let kind: DatabaseConnectionKind;
  if (isLocalDatabaseHost(host)) kind = 'local';
  else if (host.endsWith('.pooler.supabase.com'))
    kind = port === 6543 ? 'supabase-transaction-pooler' : 'supabase-session-pooler';
  else if (host.endsWith('.supabase.co')) kind = 'supabase-direct';
  else kind = 'other-remote';

  return {
    kind,
    host,
    port,
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
    user: decodeURIComponent(url.username),
    params: [...url.searchParams.keys()],
  };
}
