import { isAbsolute } from 'node:path';
import { z } from 'zod';
import { describeDatabaseUrl } from './database-url.ts';

const postgresUrl = z.url().refine((value) => /^postgres(ql)?:\/\//.test(value), {
  message: 'Deve ser uma URL PostgreSQL (postgres:// ou postgresql://)',
});

const baseShape = {
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  /** Conexão usada em execução pela API e pelo worker (processos persistentes). */
  DATABASE_URL: postgresUrl,
  /** Máximo de conexões do pool `pg` por processo. */
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  /**
   * SSL em execução. `verify-full` valida a cadeia do certificado e o hostname.
   * Obrigatório para qualquer banco que não seja local.
   */
  DATABASE_SSL_MODE: z.enum(['disable', 'verify-full']).default('disable'),
  /**
   * Caminho ABSOLUTO do certificado CA (ex.: prod-ca-2021.crt do Supabase), fora do
   * repositório. Absoluto porque API e worker rodam com diretórios de trabalho diferentes.
   */
  DATABASE_SSL_CA_PATH: z
    .string()
    .refine((value) => isAbsolute(value), { message: 'Deve ser um caminho absoluto' })
    .optional(),
};

/**
 * No driver `pg` (pg-connection-string 2.14), parâmetros de SSL na URL SOBRESCREVEM o objeto
 * `ssl` explícito: `sslmode=require` vira `{}` e `sslnegotiation=direct` vira `true`, ambos
 * descartando a CA configurada. Por isso qualquer `ssl*` (e `uselibpqcompat`) é recusado.
 */
const isSslUrlParam = (param: string): boolean => {
  const name = param.toLowerCase();
  return name.startsWith('ssl') || name === 'uselibpqcompat';
};

type DatabaseEnvFields = {
  DATABASE_URL: string;
  DATABASE_SSL_MODE: 'disable' | 'verify-full';
  DATABASE_SSL_CA_PATH?: string | undefined;
};

/** Regras de segurança da conexão com o banco, aplicadas a todos os processos. */
function validateDatabaseSecurity(env: DatabaseEnvFields, ctx: z.RefinementCtx): void {
  let info;
  try {
    info = describeDatabaseUrl(env.DATABASE_URL);
  } catch {
    return; // formato inválido já é reportado pelo validador de URL
  }

  const conflicting = info.params.filter(isSslUrlParam);
  if (conflicting.length > 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['DATABASE_URL'],
      message: `Remova ${conflicting.join(', ')} da URL: o SSL em execução é configurado por DATABASE_SSL_MODE e DATABASE_SSL_CA_PATH`,
    });
  }

  if (info.kind !== 'local' && env.DATABASE_SSL_MODE !== 'verify-full') {
    ctx.addIssue({
      code: 'custom',
      path: ['DATABASE_SSL_MODE'],
      message: 'Bancos remotos exigem DATABASE_SSL_MODE=verify-full',
    });
  }

  if (env.DATABASE_SSL_MODE === 'verify-full' && !env.DATABASE_SSL_CA_PATH) {
    ctx.addIssue({
      code: 'custom',
      path: ['DATABASE_SSL_CA_PATH'],
      message: 'Obrigatório quando DATABASE_SSL_MODE=verify-full (certificado CA do Supabase)',
    });
  }
}

export const baseEnvSchema = z.object(baseShape).superRefine(validateDatabaseSecurity);

export const apiEnvSchema = z
  .object({
    ...baseShape,
    API_PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  })
  .superRefine(validateDatabaseSecurity);

export const workerEnvSchema = baseEnvSchema;

export type BaseEnv = z.infer<typeof baseEnvSchema>;
export type ApiEnv = z.infer<typeof apiEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;

export class EnvValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Configuração de ambiente inválida:\n- ${issues.join('\n- ')}`);
    this.name = 'EnvValidationError';
    this.issues = issues;
  }
}

/**
 * Valida variáveis de ambiente contra um schema. Falha rápido e com mensagem
 * clara; nunca inclui valores (podem ser segredos) na mensagem de erro.
 */
export function parseEnv<TSchema extends z.ZodType>(
  schema: TSchema,
  source: Record<string, string | undefined> = process.env,
): z.infer<TSchema> {
  const result = schema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues.map(
      (issue) => `${issue.path.join('.') || '(raiz)'}: ${issue.message}`,
    );
    throw new EnvValidationError(issues);
  }
  return result.data;
}
