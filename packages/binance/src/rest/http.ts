import type { z } from 'zod';
import {
  BinanceError,
  BinanceHttpError,
  BinanceIpBanError,
  BinanceNetworkError,
  BinanceRateLimitError,
  BinanceResponseValidationError,
  BinanceRestrictedLocationError,
} from '../errors.ts';
import { systemClock, type Clock, type WindowLimiter } from './rate-limiter.ts';

export type QueryValue = string | number | undefined;

/** Subconjunto do fetch global usado aqui (facilita injetar um fake nos testes). */
export type FetchLike = (
  url: string,
  init: { method: 'GET'; headers: Record<string, string>; signal: AbortSignal },
) => Promise<{
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

export interface RequestEvent {
  path: string;
  status: number | 'network-error';
  attempt: number;
  durationMs: number;
  usedWeight1m?: number;
}

export interface HttpClientOptions {
  baseUrl: string;
  /** Limitador de peso global da API (REQUEST_WEIGHT). */
  limiter: WindowLimiter;
  fetch?: FetchLike;
  clock?: Clock;
  timeoutMs?: number;
  /** Tentativas extras para erros temporários (5xx, rede, 429). Padrão 3. */
  maxRetries?: number;
  baseBackoffMs?: number;
  random?: () => number;
  userAgent?: string;
  onRequest?: (event: RequestEvent) => void;
}

export interface GetOptions<T> {
  path: string;
  query?: Record<string, QueryValue>;
  weight: number;
  schema: z.ZodType<T>;
  /** Limitadores adicionais específicos do endpoint (ex.: /futures/data). */
  extraLimiters?: readonly { limiter: WindowLimiter; cost: number }[];
}

export interface HttpClient {
  get<T>(options: GetOptions<T>): Promise<T>;
}

const DEFAULT_RETRY_AFTER_MS = 60_000;

export function parseRetryAfterMs(header: string | null): number | undefined {
  if (header === null) return undefined;
  const seconds = Number(header.trim());
  if (!Number.isFinite(seconds) || seconds < 0) return undefined;
  return Math.ceil(seconds * 1000);
}

export function buildQueryString(query: Record<string, QueryValue> | undefined): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.append(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** Lista resumida dos problemas de validação (caminho + mensagem, sem valores). */
export function summarizeZodIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${issue.path.join('.') || '(raiz)'}: ${issue.message}`);
}

function parseErrorBody(text: string): { code?: number; msg?: string } {
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === 'object') {
      const { code, msg } = body as Record<string, unknown>;
      return {
        ...(typeof code === 'number' ? { code } : {}),
        ...(typeof msg === 'string' ? { msg: msg.slice(0, 200) } : {}),
      };
    }
  } catch {
    // corpo não-JSON: ignorado
  }
  return {};
}

export function createHttpClient(options: HttpClientOptions): HttpClient {
  const clock = options.clock ?? systemClock;
  const doFetch: FetchLike = options.fetch ?? ((url, init) => fetch(url, init));
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxRetries = options.maxRetries ?? 3;
  const baseBackoffMs = options.baseBackoffMs ?? 500;
  const random = options.random ?? Math.random;
  const headers = { accept: 'application/json', 'user-agent': options.userAgent ?? 'cryptoradar' };

  const backoff = (attempt: number) =>
    Math.round(baseBackoffMs * 2 ** attempt * (0.5 + random() * 0.5));

  async function attemptOnce<T>(opts: GetOptions<T>, attempt: number): Promise<T> {
    await options.limiter.acquire(opts.weight);
    for (const extra of opts.extraLimiters ?? []) await extra.limiter.acquire(extra.cost);

    const url = `${options.baseUrl}${opts.path}${buildQueryString(opts.query)}`;
    const started = clock.now();
    let response: Awaited<ReturnType<FetchLike>>;
    let text: string;
    try {
      response = await doFetch(url, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
      text = await response.text();
    } catch (error) {
      options.onRequest?.({
        path: opts.path,
        status: 'network-error',
        attempt,
        durationMs: clock.now() - started,
      });
      const cause = error instanceof Error ? error.name : 'desconhecido';
      throw new BinanceNetworkError(opts.path, cause);
    }

    const usedHeader = response.headers.get('x-mbx-used-weight-1m');
    const usedWeight = usedHeader === null ? undefined : Number(usedHeader);
    if (usedWeight !== undefined && Number.isFinite(usedWeight)) {
      options.limiter.observeUsed(usedWeight);
    }
    options.onRequest?.({
      path: opts.path,
      status: response.status,
      attempt,
      durationMs: clock.now() - started,
      ...(usedWeight !== undefined && Number.isFinite(usedWeight)
        ? { usedWeight1m: usedWeight }
        : {}),
    });

    const status = response.status;
    if (status === 429 || status === 418) {
      const retryAfterMs =
        parseRetryAfterMs(response.headers.get('retry-after')) ?? DEFAULT_RETRY_AFTER_MS;
      options.limiter.pauseUntil(clock.now() + retryAfterMs);
      throw status === 429
        ? new BinanceRateLimitError(opts.path, retryAfterMs)
        : new BinanceIpBanError(opts.path, retryAfterMs);
    }
    if (status === 451) throw new BinanceRestrictedLocationError(opts.path);
    if (status < 200 || status >= 300) {
      const body = parseErrorBody(text);
      throw new BinanceHttpError(opts.path, status, body.code, body.msg);
    }

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new BinanceResponseValidationError(opts.path, ['corpo não é JSON']);
    }
    const parsed = opts.schema.safeParse(json);
    if (!parsed.success) {
      throw new BinanceResponseValidationError(opts.path, summarizeZodIssues(parsed.error));
    }
    return parsed.data;
  }

  return {
    async get<T>(opts: GetOptions<T>): Promise<T> {
      for (let attempt = 0; ; attempt++) {
        try {
          return await attemptOnce(opts, attempt);
        } catch (error) {
          if (!(error instanceof BinanceError) || !error.retryable || attempt >= maxRetries)
            throw error;
          // 429 já pausou o limitador até o Retry-After; os demais usam backoff.
          if (!(error instanceof BinanceRateLimitError)) await clock.sleep(backoff(attempt));
        }
      }
    },
  };
}
