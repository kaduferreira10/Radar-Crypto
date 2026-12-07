import { describe, expect, it } from 'vitest';
import { createFakeClock } from '../testing/fixtures.ts';
import { createWindowLimiter, requestWeightPerMinute } from './rate-limiter.ts';

describe('createWindowLimiter', () => {
  it('aplica a folga de segurança e espera a próxima janela', async () => {
    const clock = createFakeClock(60_000 * 100);
    const limiter = createWindowLimiter({ limit: 100, windowMs: 60_000, safetyRatio: 0.5, clock });
    expect(limiter.budget).toBe(50);
    await limiter.acquire(30);
    await limiter.acquire(20);
    expect(clock.sleeps).toEqual([]);
    await limiter.acquire(1);
    expect(clock.sleeps).toEqual([60_000]);
  });

  it('sincroniza com o peso usado informado pelo servidor', async () => {
    const clock = createFakeClock(60_000 * 100 + 10_000);
    const limiter = createWindowLimiter({ limit: 100, windowMs: 60_000, clock });
    limiter.observeUsed(49);
    await limiter.acquire(2);
    expect(clock.sleeps).toEqual([50_000]);
  });

  it('respeita pausas (Retry-After)', async () => {
    const clock = createFakeClock(1_000_000);
    const limiter = createWindowLimiter({ limit: 100, windowMs: 60_000, clock });
    limiter.pauseUntil(1_000_000 + 5_000);
    await limiter.acquire(1);
    expect(clock.sleeps[0]).toBe(5_000);
  });

  it('serve pedidos concorrentes em ordem sem estourar o orçamento', async () => {
    const clock = createFakeClock(0);
    const limiter = createWindowLimiter({ limit: 10, windowMs: 1_000, safetyRatio: 1, clock });
    const done: number[] = [];
    await Promise.all([1, 2, 3].map((n) => limiter.acquire(4).then(() => done.push(n))));
    expect(done).toEqual([1, 2, 3]);
    expect(clock.sleeps).toEqual([1_000]);
  });

  it('valida parâmetros', async () => {
    expect(() => createWindowLimiter({ limit: 1, windowMs: 0 })).toThrow();
    expect(() => createWindowLimiter({ limit: 1, windowMs: 1, safetyRatio: 2 })).toThrow();
    await expect(createWindowLimiter({ limit: 1, windowMs: 1 }).acquire(-1)).rejects.toThrow();
  });
});

describe('requestWeightPerMinute', () => {
  it('lê somente REQUEST_WEIGHT por 1 minuto', () => {
    const limits = [
      { rateLimitType: 'ORDERS', interval: 'SECOND', intervalNum: 10, limit: 50 },
      { rateLimitType: 'REQUEST_WEIGHT', interval: 'MINUTE', intervalNum: 1, limit: 1234 },
    ];
    expect(requestWeightPerMinute(limits)).toBe(1234);
    expect(requestWeightPerMinute(limits.slice(0, 1))).toBeUndefined();
  });
});
