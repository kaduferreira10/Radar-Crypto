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
  /**
   * Alternativa a DATABASE_SSL_CA_PATH para hospedagens sem arquivos (ex.: Railway): o
   * conteúdo PEM do certificado CA. Aceita quebras de linha reais ou escritas como \\n.
   * Não é segredo (é o certificado público do Supabase), mas fica fora do repositório.
   */
  DATABASE_SSL_CA: z
    .string()
    .transform((value) => value.replace(/\\n/g, '\n').trim())
    .refine((value) => value.includes('-----BEGIN CERTIFICATE-----'), {
      message: 'Cole o certificado PEM completo (começa com -----BEGIN CERTIFICATE-----)',
    })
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
  DATABASE_SSL_CA?: string | undefined;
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

  if (env.DATABASE_SSL_CA_PATH && env.DATABASE_SSL_CA) {
    ctx.addIssue({
      code: 'custom',
      path: ['DATABASE_SSL_CA'],
      message: 'Use DATABASE_SSL_CA_PATH ou DATABASE_SSL_CA, não as duas',
    });
  }

  if (
    env.DATABASE_SSL_MODE === 'verify-full' &&
    !env.DATABASE_SSL_CA_PATH &&
    !env.DATABASE_SSL_CA
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['DATABASE_SSL_CA_PATH'],
      message:
        'Obrigatório quando DATABASE_SSL_MODE=verify-full: DATABASE_SSL_CA_PATH (arquivo) ou DATABASE_SSL_CA (conteúdo) com o certificado CA do Supabase',
    });
  }
}

export const baseEnvSchema = z.object(baseShape).superRefine(validateDatabaseSecurity);

export const apiEnvSchema = z
  .object({
    ...baseShape,
    API_PORT: z.coerce.number().int().min(1).max(65_535).optional(),
    /** Porta definida pela hospedagem (Railway, Render). Usada quando API_PORT não existe. */
    PORT: z.coerce.number().int().min(1).max(65_535).optional(),
    /**
     * Cabeçalho com o IP real do visitante, posto pelo proxy da hospedagem (Railway:
     * x-real-ip). Só defina atrás de um proxy que sobrescreve esse cabeçalho; ausente,
     * vale o IP da conexão. Usado no limite de requisições e no de tentativas de login.
     */
    CLIENT_IP_HEADER: z
      .string()
      .regex(/^[A-Za-z0-9-]{1,64}$/, 'Nome de cabeçalho inválido (ex.: x-real-ip)')
      .transform((value) => value.toLowerCase())
      .optional(),
    /** Requisições por minuto por IP na API pública /v1. 0 desliga o limite. */
    API_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(0).max(100_000).default(120),
    /**
     * Pasta do site montado (`vite build`) que a API entrega no mesmo endereço. Caminho
     * absoluto. Ausente: usa apps/web/dist se existir; senão a API não entrega o site.
     */
    WEB_DIST_DIR: z
      .string()
      .refine((value) => isAbsolute(value), { message: 'Deve ser um caminho absoluto' })
      .optional(),
    /**
     * Origens autorizadas a chamar a API pelo navegador (CORS), separadas por vírgula.
     * Ex.: http://localhost:5173. Ausente: nenhum cabeçalho CORS (só mesma origem).
     */
    API_CORS_ORIGINS: z
      .string()
      .transform((value) =>
        value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      )
      .pipe(
        z
          .array(
            z
              .url()
              .refine((u) => /^https?:\/\/[^/]+$/.test(u), 'Use só esquema e host, sem caminho'),
          )
          .min(1),
      )
      .optional(),
    /** Limite de armazenamento do plano do banco, mostrado no painel (Supabase Free = 500 MB). */
    DATABASE_SIZE_LIMIT_MB: z.coerce.number().int().min(100).max(1_000_000).default(500),
    /**
     * Painel do administrador (proposta 0005). Sem as duas variáveis o painel fica
     * desligado e as rotas /auth e /admin respondem 503. Segredo aleatório, só no servidor.
     */
    BETTER_AUTH_SECRET: z.string().min(32, 'Use pelo menos 32 caracteres aleatórios').optional(),
    /** Endereço público da API (ex.: https://api.exemplo.com), usado nos cookies de sessão. */
    BETTER_AUTH_URL: z.url().optional(),
    /**
     * Código do primeiro acesso, criado pelo administrador na hospedagem. Só vale
     * enquanto não existe conta; depois pode ser removido.
     */
    ADMIN_SETUP_CODE: z.string().min(16, 'Use pelo menos 16 caracteres').optional(),
    /** Chave da IA (proposta 0004). O valor nunca é exposto; o painel só mostra se existe. */
    ANTHROPIC_API_KEY: z.string().min(1).optional(),
  })
  .transform(({ PORT, API_PORT, ...rest }) => ({ ...rest, API_PORT: API_PORT ?? PORT ?? 3000 }))
  .superRefine((env, ctx) => {
    validateDatabaseSecurity(env, ctx);
    if (Boolean(env.BETTER_AUTH_SECRET) !== Boolean(env.BETTER_AUTH_URL)) {
      ctx.addIssue({
        code: 'custom',
        path: [env.BETTER_AUTH_SECRET ? 'BETTER_AUTH_URL' : 'BETTER_AUTH_SECRET'],
        message: 'BETTER_AUTH_SECRET e BETTER_AUTH_URL devem ser definidas juntas',
      });
    }
    if (
      env.NODE_ENV === 'production' &&
      env.BETTER_AUTH_URL &&
      !env.BETTER_AUTH_URL.startsWith('https://')
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['BETTER_AUTH_URL'],
        message: 'Em produção use https (cookies de sessão seguros)',
      });
    }
  });

const booleanFlag = (fallback: 'true' | 'false') =>
  z
    .enum(['true', 'false'])
    .default(fallback)
    .transform((value) => value === 'true');

const symbolList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(z.string().regex(/^[A-Z0-9]{2,40}$/, 'Símbolo inválido (ex.: BTCUSDT)'))
      .min(1)
      .max(50),
  );

export const workerEnvSchema = z
  .object({
    ...baseShape,
    /** Liga a ingestão de dados da Binance. Desligada, o worker só faz heartbeat. */
    INGESTION_ENABLED: booleanFlag('true'),
    /**
     * Liga a coleta de USDⓈ-M Futures (e a seleção automática do universo, que
     * depende dela). Exige rodar onde a Binance oferece Futures: em locais
     * restritos a API responde HTTP 451 e isso não deve ser contornado.
     */
    BINANCE_FUTURES_ENABLED: booleanFlag('false'),
    /**
     * Somente desenvolvimento: lista fixa de símbolos (ex.: BTCUSDT,ETHUSDT)
     * usada quando não há universo ativo. Recusada em produção, onde o universo
     * vem sempre da seleção auditável.
     */
    INGESTION_SYMBOLS: symbolList.optional(),
    /** Limite de armazenamento do plano do banco (Supabase Free = 500 MB). */
    DATABASE_SIZE_LIMIT_MB: z.coerce.number().int().min(100).max(1_000_000).default(500),
  })
  .superRefine((env, ctx) => {
    validateDatabaseSecurity(env, ctx);
    if (env.NODE_ENV === 'production' && env.INGESTION_SYMBOLS) {
      ctx.addIssue({
        code: 'custom',
        path: ['INGESTION_SYMBOLS'],
        message: 'Não permitido em produção: o universo vem da seleção registrada no banco',
      });
    }
  });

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
