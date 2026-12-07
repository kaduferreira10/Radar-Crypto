import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  BinanceHttpError,
  BinanceIpBanError,
  BinanceNetworkError,
  BinanceRateLimitError,
  BinanceResponseValidationError,
  BinanceRestrictedLocationError,
} from '../errors.ts';
import { createFakeClock } from '../testing/fixtures.ts';
import { buildQueryString, createHttpClient, parseRetryAfterMs, type FetchLike } from './http.ts';
import { createWindowLimiter } from './rate-limiter.ts';

interface FakeReply {
  status: number;
  body?: string;
  headers?: Record<string, string>;
  throws?: Error;
}

function setup(replies: FakeReply[], maxRetries = 3) {
  const clock = createFakeClock(1_000_000);
  const limiter = createWindowLimiter({ limit: 1000, windowMs: 60_000, clock });
  const calls: string[] = [];
  const fetch: FetchLike = async (url) => {
    calls.push(url);
    const reply = replies.shift();
    if (!reply) throw new Error('sem resposta configurada');
    if (reply.throws) throw reply.throws;
    const headers = new Map(Object.entries(reply.headers ?? {}));
    return {
      status: reply.status,
      headers: { get: (name: string) => headers.get(name.toLowerCase()) ?? null },
      text: async () => reply.body ?? '',
    };
  };
  const http = createHttpClient({
    baseUrl: 'https://example.invalid',
    limiter,
    fetch,
    clock,
    maxRetries,
    random: () => 1,
  });
  return { http, clock, limiter, calls };
}

const schema = z.object({ ok: z.boolean() });
const get = (http: ReturnType<typeof setup>['http']) =>
  http.get({ path: '/x', query: { a: 1, b: undefined, s: 'A/B' }, weight: 2, schema });

describe('createHttpClient', () => {
  it('monta a URL, valida a resposta e sincroniza o peso usado', async () => {
    const { http, calls, limiter } = setup([
      { status: 200, body: '{"ok":true}', headers: { 'x-mbx-used-weight-1m': '40' } },
    ]);
    await expect(get(http)).resolves.toEqual({ ok: true });
    expect(calls).toEqual(['https://example.invalid/x?a=1&s=A%2FB']);
    expect(limiter.budget).toBe(500);
  });

  it('rejeita resposta fora do formato sem repetir', async () => {
    const { http, calls } = setup([{ status: 200, body: '{"ok":"sim"}' }]);
    await expect(get(http)).rejects.toBeInstanceOf(BinanceResponseValidationError);
    expect(calls).toHaveLength(1);
  });

  it('rejeita corpo que não é JSON', async () => {
    const { http } = setup([{ status: 200, body: '<html>' }]);
    await expect(get(http)).rejects.toBeInstanceOf(BinanceResponseValidationError);
  });

  it('429: pausa pelo Retry-After e repete', async () => {
    const { http, clock, calls } = setup([
      { status: 429, headers: { 'retry-after': '7' } },
      { status: 200, body: '{"ok":true}' },
    ]);
    await expect(get(http)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
    expect(clock.sleeps).toContain(7_000);
  });

  it('429 persistente esgota as tentativas', async () => {
    const replies = Array.from({ length: 3 }, () => ({
      status: 429,
      headers: { 'retry-after': '1' },
    }));
    const { http } = setup(replies, 2);
    await expect(get(http)).rejects.toBeInstanceOf(BinanceRateLimitError);
  });

  it('418: nunca repete e pausa o limitador', async () => {
    const { http, calls, limiter, clock } = setup([
      { status: 418, headers: { 'retry-after': '120' } },
    ]);
    await expect(get(http)).rejects.toBeInstanceOf(BinanceIpBanError);
    expect(calls).toHaveLength(1);
    expect(limiter.pausedUntil).toBe(clock.now() + 120_000);
  });

  it('451: localização bloqueada, sem repetição', async () => {
    const { http, calls } = setup([{ status: 451 }]);
    await expect(get(http)).rejects.toBeInstanceOf(BinanceRestrictedLocationError);
    expect(calls).toHaveLength(1);
  });

  it('5xx e falha de rede: repete com backoff', async () => {
    const { http, calls, clock } = setup([
      { status: 503 },
      { status: 0, throws: new Error('ECONNRESET') },
      { status: 200, body: '{"ok":true}' },
    ]);
    await expect(get(http)).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(3);
    expect(clock.sleeps).toEqual([500, 1000]);
  });

  it('falha de rede persistente vira BinanceNetworkError', async () => {
    const { http } = setup([{ status: 0, throws: new Error('x') }], 0);
    await expect(get(http)).rejects.toBeInstanceOf(BinanceNetworkError);
  });

  it('4xx devolve código e mensagem da Binance sem repetir', async () => {
    const { http, calls } = setup([
      { status: 400, body: '{"code":-1121,"msg":"Invalid symbol."}' },
    ]);
    const error = await get(http).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BinanceHttpError);
    expect((error as BinanceHttpError).code).toBe(-1121);
    expect(calls).toHaveLength(1);
  });
});

describe('utilitários HTTP', () => {
  it('parseRetryAfterMs', () => {
    expect(parseRetryAfterMs('3')).toBe(3000);
    expect(parseRetryAfterMs(null)).toBeUndefined();
    expect(parseRetryAfterMs('abc')).toBeUndefined();
  });
  it('buildQueryString ignora undefined', () => {
    expect(buildQueryString({ a: undefined })).toBe('');
    expect(buildQueryString(undefined)).toBe('');
  });
});
