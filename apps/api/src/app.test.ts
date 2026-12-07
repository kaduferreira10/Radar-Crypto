import { describe, expect, it } from 'vitest';
import { createLogger } from '@cryptoradar/logger';
import type { DatabaseHealth } from '@cryptoradar/db';
import { createApp, type HealthResponse } from './app.ts';

const silentLogger = createLogger({ level: 'fatal', write: () => {} });

function appWith(database: DatabaseHealth) {
  return createApp({
    logger: silentLogger,
    version: '1.2.3',
    checkDatabase: async () => database,
    now: () => new Date('2026-01-01T00:00:00.000Z'),
  });
}

describe('GET /health', () => {
  it('responde 200 e status ok quando o banco está acessível', async () => {
    const res = await appWith({ status: 'up', latencyMs: 2 }).request('/health');
    expect(res.status).toBe(200);
    const body = (await res.json()) as HealthResponse;
    expect(body).toEqual({
      status: 'ok',
      service: 'api',
      version: '1.2.3',
      timestamp: '2026-01-01T00:00:00.000Z',
      checks: { database: { status: 'up', latencyMs: 2 } },
    });
  });

  it('responde 503 e status degraded quando o banco está fora', async () => {
    const res = await appWith({ status: 'down', latencyMs: 5, error: 'Error' }).request('/health');
    expect(res.status).toBe(503);
    expect(((await res.json()) as HealthResponse).status).toBe('degraded');
  });

  it('envia cabeçalhos de segurança', async () => {
    const res = await appWith({ status: 'up', latencyMs: 1 }).request('/health');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
  });
});

describe('erros', () => {
  it('rota inexistente retorna 404 em JSON', async () => {
    const res = await appWith({ status: 'up', latencyMs: 1 }).request('/nao-existe');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Rota não encontrada' },
    });
  });

  it('erro inesperado retorna 500 sem expor detalhes internos', async () => {
    const app = createApp({
      logger: silentLogger,
      version: '0.0.0',
      checkDatabase: async () => {
        throw new Error('detalhe interno sensível');
      },
    });
    const res = await app.request('/health');
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('sensível');
  });
});
