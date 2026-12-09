import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { createLogger } from '@cryptoradar/logger';
import { createApp } from '../app.ts';
import { INTERNAL_CLIENT_IP_HEADER, resolveClientIp, withClientIpHeader } from './client-ip.ts';
import { rateLimit } from './rate-limit.ts';
import { createWebAssets, isApiPath } from './web.ts';

const silentLogger = createLogger({ level: 'fatal', write: () => {} });

describe('resolveClientIp', () => {
  const ipApp = (header?: string) => {
    const app = new Hono();
    app.get('/', (c) => c.text(resolveClientIp(c, header) ?? 'nenhum'));
    return app;
  };

  it('com cabeçalho confiável, lê só ele', async () => {
    const res = await ipApp('x-real-ip').request('/', {
      headers: { 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '1.1.1.1' },
    });
    expect(await res.text()).toBe('203.0.113.7');
  });

  it('sem cabeçalho configurado, ignora x-forwarded-for (pode ser inventado)', async () => {
    const res = await ipApp().request('/', { headers: { 'x-forwarded-for': '1.1.1.1' } });
    expect(await res.text()).toBe('nenhum');
  });

  it('repassa ao login só o IP resolvido, descartando cópia do visitante', () => {
    const original = new Request('http://x/auth/sign-in/email', {
      method: 'POST',
      headers: { [INTERNAL_CLIENT_IP_HEADER]: '6.6.6.6' },
    });
    expect(withClientIpHeader(original, '203.0.113.7').headers.get(INTERNAL_CLIENT_IP_HEADER)).toBe(
      '203.0.113.7',
    );
    expect(withClientIpHeader(original, undefined).headers.has(INTERNAL_CLIENT_IP_HEADER)).toBe(
      false,
    );
  });
});

describe('rateLimit', () => {
  function limited(limit: number, clock: { t: number }) {
    const app = new Hono();
    app.use(
      rateLimit({
        limit,
        windowMs: 60_000,
        keyOf: (c) => c.req.header('x-ip'),
        now: () => clock.t,
      }),
    );
    app.get('/', (c) => c.text('ok'));
    return app;
  }

  it('responde 429 com Retry-After depois do limite, por IP, e libera na janela seguinte', async () => {
    const clock = { t: 0 };
    const app = limited(2, clock);
    const get = (ip: string) => app.request('/', { headers: { 'x-ip': ip } });
    expect((await get('a')).status).toBe(200);
    const second = await get('a');
    expect(second.headers.get('ratelimit-remaining')).toBe('0');
    const blocked = await get('a');
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe('60');
    expect(((await blocked.json()) as { error: { code: string } }).error.code).toBe('RATE_LIMITED');
    expect((await get('b')).status).toBe(200);
    clock.t = 60_000;
    expect((await get('a')).status).toBe(200);
  });

  it('esquece IPs antigos quando a memória enche', async () => {
    const clock = { t: 0 };
    const app = new Hono();
    app.use(
      rateLimit({
        limit: 1,
        windowMs: 60_000,
        keyOf: (c) => c.req.header('x-ip'),
        now: () => clock.t,
        maxKeys: 2,
      }),
    );
    app.get('/', (c) => c.text('ok'));
    const get = (ip: string) => app.request('/', { headers: { 'x-ip': ip } });
    await get('a');
    await get('b');
    await get('c'); // "a" é esquecido
    expect((await get('a')).status).toBe(200);
  });
});

describe('API entregando o site (proposta 0006)', () => {
  function webDir() {
    const dir = mkdtempSync(join(tmpdir(), 'cryptoradar-web-'));
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><title>CryptoRadar</title>');
    writeFileSync(join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
    return dir;
  }

  function appWithWeb(rateLimitPerMinute?: number) {
    const web = createWebAssets(webDir());
    if (!web) throw new Error('site de teste não encontrado');
    return createApp({
      logger: silentLogger,
      version: '0.0.0',
      checkDatabase: async () => ({ status: 'up', latencyMs: 1 }),
      web,
      clientIpHeader: 'x-real-ip',
      ...(rateLimitPerMinute ? { rateLimitPerMinute } : {}),
    });
  }

  it('sem index.html, não liga o site', () => {
    expect(createWebAssets(mkdtempSync(join(tmpdir(), 'vazio-')))).toBeUndefined();
  });

  it('entrega a página inicial e os arquivos com cache certo', async () => {
    const app = appWithWeb();
    const home = await app.request('/');
    expect(home.status).toBe(200);
    expect(await home.text()).toContain('CryptoRadar');
    expect(home.headers.get('cache-control')).toBe('no-cache');
    const asset = await app.request('/assets/app-abc123.js');
    expect(asset.status).toBe(200);
    expect(asset.headers.get('cache-control')).toContain('immutable');
  });

  it('rotas do React recebem o index.html; a página /admin também', async () => {
    const app = appWithWeb();
    for (const path of ['/ativo/BTCUSDT', '/termos', '/admin']) {
      const res = await app.request(path);
      expect(res.status, path).toBe(200);
      expect(await res.text(), path).toContain('CryptoRadar');
    }
  });

  it('caminhos da API continuam em JSON; arquivo inexistente é 404', async () => {
    const app = appWithWeb();
    expect((await app.request('/health')).headers.get('content-type')).toContain('json');
    const admin = await app.request('/admin/me');
    expect(admin.status).toBe(503);
    const v1 = await app.request('/v1/nao-existe');
    expect(v1.status).toBe(404);
    expect(v1.headers.get('content-type')).toContain('json');
    expect((await app.request('/assets/velho.js')).status).toBe(404);
  });

  it('o limite de requisições vale para /v1 e não para o site', async () => {
    const app = appWithWeb(1);
    const ip = { headers: { 'x-real-ip': '203.0.113.9' } };
    await app.request('/v1/x', ip);
    expect((await app.request('/v1/x', ip)).status).toBe(429);
    expect((await app.request('/', ip)).status).toBe(200);
  });

  it('isApiPath separa API e páginas', () => {
    expect(isApiPath('/v1/radar')).toBe(true);
    expect(isApiPath('/admin/status')).toBe(true);
    expect(isApiPath('/admin')).toBe(false);
    expect(isApiPath('/ativo/BTCUSDT')).toBe(false);
  });
});
