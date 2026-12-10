import type { Context, MiddlewareHandler } from 'hono';

export interface RateLimitOptions {
  /** Requisições permitidas por IP em cada janela. */
  limit: number;
  windowMs: number;
  /** IP do visitante; undefined cai num balde compartilhado (proteção mínima). */
  keyOf: (c: Context) => string | undefined;
  now?: () => number;
  /** Máximo de IPs lembrados; acima disso os mais antigos são esquecidos. */
  maxKeys?: number;
}

const SHARED_KEY = 'sem-ip';

/**
 * Limite de requisições em memória por IP, janela fixa. Suficiente para um único
 * processo da API (Railway, uma réplica). Responde 429 com Retry-After.
 */
export function rateLimit(options: RateLimitOptions): MiddlewareHandler {
  const now = options.now ?? Date.now;
  const maxKeys = options.maxKeys ?? 50_000;
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return async (c, next) => {
    const t = now();
    const key = options.keyOf(c) ?? SHARED_KEY;
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= t) {
      if (buckets.size >= maxKeys) {
        for (const [k, b] of buckets) if (b.resetAt <= t) buckets.delete(k);
        // Ainda cheio: esquece o mais antigo (o Map guarda a ordem de inserção).
        if (buckets.size >= maxKeys) {
          const oldest = buckets.keys().next().value;
          if (oldest !== undefined) buckets.delete(oldest);
        }
      }
      bucket = { count: 0, resetAt: t + options.windowMs };
      buckets.delete(key);
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    const remaining = Math.max(0, options.limit - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - t) / 1000));
    if (bucket.count > options.limit) {
      c.header('Retry-After', String(resetSeconds));
      c.header('RateLimit-Limit', String(options.limit));
      c.header('RateLimit-Remaining', '0');
      c.header('RateLimit-Reset', String(resetSeconds));
      return c.json(
        {
          error: {
            code: 'RATE_LIMITED',
            message: 'Muitas requisições. Aguarde um pouco e tente de novo.',
          },
        },
        429,
      );
    }
    await next();
    c.header('RateLimit-Limit', String(options.limit));
    c.header('RateLimit-Remaining', String(remaining));
    c.header('RateLimit-Reset', String(resetSeconds));
  };
}
