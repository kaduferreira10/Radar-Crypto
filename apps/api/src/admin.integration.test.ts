import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { describeDatabaseUrl } from '@cryptoradar/config';
import { createPrismaClient } from '@cryptoradar/db';
import { createLogger } from '@cryptoradar/logger';
import { createAuth } from './admin/auth.ts';
import { createApp } from './app.ts';

// Dados SINTÉTICOS: conta de teste fictícia, segredo e código só deste teste.

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL não definida');
if (describeDatabaseUrl(url).kind !== 'local') throw new Error('TEST_DATABASE_URL deve ser local');
const db = createPrismaClient({ databaseUrl: url });

const ORIGIN = 'http://localhost:5173';
const SETUP_CODE = 'codigo-de-teste-123456';
const EMAIL = 'admin@exemplo.test';
const PASSWORD = 'senha-de-teste-longa';
const logger = createLogger({ level: 'fatal', write: () => {} });

const app = createApp({
  logger,
  version: 'test',
  checkDatabase: async () => ({ status: 'up', latencyMs: 1 }),
  db,
  corsOrigins: [ORIGIN],
  admin: {
    auth: createAuth({
      db,
      secret: 'segredo-de-teste-com-mais-de-32-caracteres',
      baseURL: 'http://localhost:3000',
      trustedOrigins: [ORIGIN],
      production: false,
    }),
    setupCode: SETUP_CODE,
    aiKeyConfigured: false,
    databaseSizeLimitBytes: 500 * 1_048_576,
  },
});

type Json = Record<string, unknown> & {
  error?: { code: string; reasons?: string[] };
};

async function call(
  method: string,
  path: string,
  body?: unknown,
  cookie?: string,
): Promise<{ res: Response; body: Json }> {
  const headers: Record<string, string> = { Origin: ORIGIN };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await app.request(path, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return { res, body: (text ? JSON.parse(text) : {}) as Json };
}

function sessionCookie(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}

beforeAll(async () => {
  await db.$executeRawUnsafe(`
    TRUNCATE cryptoradar.auth_session, cryptoradar.auth_account, cryptoradar.auth_verification,
      cryptoradar.auth_user, cryptoradar.app_setting, cryptoradar.setting_change RESTART IDENTITY`);
});
afterAll(async () => {
  await db.$disconnect();
});

describe('painel desligado', () => {
  it('sem configuração de login, /admin e /auth respondem 503', async () => {
    const off = createApp({
      logger,
      version: 'test',
      checkDatabase: async () => ({ status: 'up', latencyMs: 1 }),
      db,
    });
    expect((await off.request('/admin/status')).status).toBe(503);
    expect((await off.request('/auth/get-session')).status).toBe(503);
  });
});

describe('painel do administrador', () => {
  let cookie = '';

  it('primeiro acesso: pendente, recusa código errado e senha curta', async () => {
    expect((await call('GET', '/admin/setup')).body).toEqual({
      needed: true,
      codeConfigured: true,
    });
    const wrong = await call('POST', '/admin/setup', {
      code: 'errado',
      name: 'Admin',
      email: EMAIL,
      password: PASSWORD,
    });
    expect(wrong.res.status).toBe(403);
    const short = await call('POST', '/admin/setup', {
      code: SETUP_CODE,
      name: 'Admin',
      email: EMAIL,
      password: 'curta',
    });
    expect(short.res.status).toBe(400);
    expect(await db.user.count()).toBe(0);
  });

  it('primeiro acesso cria a conta uma única vez, com a senha só em hash', async () => {
    const ok = await call('POST', '/admin/setup', {
      code: SETUP_CODE,
      name: 'Admin',
      email: EMAIL.toUpperCase(),
      password: PASSWORD,
    });
    expect(ok.res.status).toBe(201);
    const again = await call('POST', '/admin/setup', {
      code: SETUP_CODE,
      name: 'Outro',
      email: 'outro@exemplo.test',
      password: PASSWORD,
    });
    expect(again.res.status).toBe(409);
    expect((await call('GET', '/admin/setup')).body.needed).toBe(false);

    const account = await db.account.findFirstOrThrow({ include: { user: true } });
    expect(account.user.email).toBe(EMAIL);
    expect(account.providerId).toBe('credential');
    expect(account.password).toBeTruthy();
    expect(account.password).not.toContain(PASSWORD);
  });

  it('não existe cadastro público', async () => {
    const res = await call('POST', '/auth/sign-up/email', {
      name: 'Intruso',
      email: 'intruso@exemplo.test',
      password: PASSWORD,
    });
    expect(res.res.ok).toBe(false);
    expect(await db.user.count()).toBe(1);
  });

  it('sem login, a área restrita responde 401', async () => {
    for (const path of ['/admin/me', '/admin/status', '/admin/settings', '/admin/changes']) {
      expect((await call('GET', path)).res.status).toBe(401);
    }
  });

  it('senha errada não entra; senha certa entra com cookie httpOnly', async () => {
    const bad = await call('POST', '/auth/sign-in/email', {
      email: EMAIL,
      password: 'errada-123456',
    });
    expect(bad.res.ok).toBe(false);
    const good = await call('POST', '/auth/sign-in/email', { email: EMAIL, password: PASSWORD });
    expect(good.res.status).toBe(200);
    const setCookie = good.res.headers.getSetCookie().join('\n');
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    cookie = sessionCookie(good.res);
    expect(cookie).not.toBe('');
    expect((await call('GET', '/admin/me', undefined, cookie)).body).toMatchObject({
      email: EMAIL,
      name: 'Admin',
    });
  });

  it('status mostra worker, ciclos, lacunas e espaço do banco', async () => {
    const { res, body } = await call('GET', '/admin/status', undefined, cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(body).toMatchObject({
      worker: { running: expect.any(Boolean) },
      openDataGaps: expect.any(Number),
      database: { limitBytes: 500 * 1_048_576, sizeBytes: expect.any(Number) },
      aiUsage: null,
    });
    expect(body.lastRuns).toHaveLength(3);
  });

  it('moedas acompanhadas: seleção vigente, última tentativa e próxima atualização', async () => {
    // Dados SINTÉTICOS: moedas fictícias AAA e BBB.
    await db.$executeRawUnsafe(`TRUNCATE cryptoradar.universe_member, cryptoradar.universe_snapshot,
      cryptoradar.ingestion_run, cryptoradar.instrument RESTART IDENTITY CASCADE`);
    const empty = await call('GET', '/admin/universe', undefined, cookie);
    expect(empty.res.status).toBe(200);
    expect(empty.body).toMatchObject({ active: null, lastAttempt: null });

    const instrument = (market: 'SPOT' | 'USDM', base: string) =>
      db.instrument.create({
        data: {
          market,
          symbol: `${base}USDT`,
          baseAsset: base,
          quoteAsset: 'USDT',
          status: 'TRADING',
          lastSyncedAt: new Date(),
        },
      });
    const aaa = await instrument('SPOT', 'AAA');
    const aaaPerp = await instrument('USDM', 'AAA');
    const bbb = await instrument('SPOT', 'BBB');
    await db.universeSnapshot.create({
      data: {
        asOf: new Date(Date.UTC(2026, 11, 7)),
        criteria: { version: '2.1.0' },
        exclusions: [
          { spotSymbol: 'NEWBUSDT', reason: 'PENDING_CLASSIFICATION' },
          { spotSymbol: 'ZZZUSDT', reason: 'LOW_VOLUME' },
        ],
        eligibleCount: 40,
        isActive: true,
        method: 'SPOT_WITH_PERPETUAL',
        changes: { added: ['BBBUSDT'], removed: [], kept: ['AAAUSDT'] },
        members: {
          create: [
            {
              rank: 1,
              spotInstrumentId: aaa.id,
              usdmInstrumentId: aaaPerp.id,
              medianQuoteVolume: '9000000',
            },
            {
              rank: 2,
              spotInstrumentId: bbb.id,
              usdmInstrumentId: null,
              medianQuoteVolume: '3000000',
            },
          ],
        },
      },
    });
    await db.ingestionRun.create({
      data: {
        job: 'universe:refresh',
        status: 'FAILED',
        finishedAt: new Date(),
        errorCode: 'UniverseChangeRejectedError',
        details: { problems: ['apenas 10 elegíveis (mínimo 30)'] },
      },
    });

    const { body } = await call('GET', '/admin/universe', undefined, cookie);
    expect(body).toMatchObject({
      active: {
        criteriaVersion: '2.1.0',
        method: 'SPOT_WITH_PERPETUAL',
        eligibleCount: 40,
        changes: { added: ['BBBUSDT'] },
        members: [
          { rank: 1, symbol: 'AAAUSDT', perpetual: 'AAAUSDT', medianQuoteVolume: '9000000' },
          { rank: 2, symbol: 'BBBUSDT', perpetual: null },
        ],
      },
      lastAttempt: {
        status: 'FAILED',
        errorCode: 'UniverseChangeRejectedError',
        problems: ['apenas 10 elegíveis (mínimo 30)'],
      },
    });
    expect(new Date(body.nextScheduledAt as string).getUTCDay()).toBe(1);
    expect(body).toMatchObject({ segment: 'CRYPTO', pendingClassification: ['NEWBUSDT'] });

    // Seção de ações tokenizadas: seleção própria, mesma lista de pendências.
    const stock = await db.instrument.create({
      data: {
        market: 'SPOT',
        symbol: 'SSSBUSDT',
        baseAsset: 'SSSB',
        quoteAsset: 'USDT',
        status: 'TRADING',
        lastSyncedAt: new Date(),
        assetClass: 'TOKENIZED_STOCK',
      },
    });
    await db.universeSnapshot.create({
      data: {
        asOf: new Date(Date.UTC(2026, 11, 7)),
        criteria: { version: '1.0.0' },
        exclusions: [{ spotSymbol: 'REVBUSDT', reason: 'PENDING_CLASSIFICATION' }],
        eligibleCount: 6,
        isActive: true,
        segment: 'TOKENIZED_STOCK',
        method: 'SPOT_ONLY',
        members: {
          create: [{ rank: 1, spotInstrumentId: stock.id, medianQuoteVolume: '5000000' }],
        },
      },
    });
    const stocks = await call('GET', '/admin/universe?segment=TOKENIZED_STOCK', undefined, cookie);
    expect(stocks.body).toMatchObject({
      segment: 'TOKENIZED_STOCK',
      pendingClassification: ['NEWBUSDT', 'REVBUSDT'],
      active: { criteriaVersion: '1.0.0', members: [{ symbol: 'SSSBUSDT', perpetual: null }] },
      lastAttempt: null,
    });
    expect((await call('GET', '/admin/universe?segment=ACOES', undefined, cookie)).res.status).toBe(
      400,
    );
    expect((await call('GET', '/admin/universe')).res.status).toBe(401);
  });

  it('configuração começa no padrão gratuito e a IA aparece indisponível', async () => {
    const { body } = await call('GET', '/admin/settings', undefined, cookie);
    expect(body).toMatchObject({
      interpretation: {
        isDefault: true,
        value: { mode: 'rules', aiModel: 'claude-haiku-5-5', aiMonthlyBudgetUsd: 10 },
      },
      ai: { available: false, keyConfigured: false },
    });
  });

  it('recusa ligar a IA enquanto ela não está disponível', async () => {
    const res = await call(
      'PUT',
      '/admin/settings/interpretation',
      { mode: 'ai', aiModel: 'claude-haiku-5-5', aiMonthlyBudgetUsd: 10, aiPolicy: 'all' },
      cookie,
    );
    expect(res.res.status).toBe(409);
    expect(res.body.error?.code).toBe('AI_UNAVAILABLE');
    expect(res.body.error?.reasons?.length).toBeGreaterThan(0);
  });

  it('recusa valores inválidos e campos desconhecidos', async () => {
    const res = await call(
      'PUT',
      '/admin/settings/interpretation',
      { mode: 'rules', aiModel: 'outro', aiMonthlyBudgetUsd: -1, aiPolicy: 'all', extra: 1 },
      cookie,
    );
    expect(res.res.status).toBe(400);
    expect((await call('PUT', '/admin/settings/desconhecida', {}, cookie)).res.status).toBe(404);
  });

  it('grava a mudança e o histórico; repetir o mesmo valor não gera histórico', async () => {
    const value = {
      mode: 'rules',
      aiModel: 'claude-sonnet-5-5',
      aiMonthlyBudgetUsd: 25,
      aiPolicy: 'directional_only',
    };
    const first = await call('PUT', '/admin/settings/interpretation', value, cookie);
    expect(first.body).toMatchObject({
      changed: true,
      setting: { value, isDefault: false, updatedBy: EMAIL },
    });
    const second = await call('PUT', '/admin/settings/interpretation', value, cookie);
    expect(second.body.changed).toBe(false);

    const { body } = await call('GET', '/admin/changes', undefined, cookie);
    expect(body.items).toEqual([
      expect.objectContaining({
        key: 'interpretation',
        oldValue: null,
        newValue: value,
        changedBy: EMAIL,
      }),
    ]);
  });

  it('o histórico não pode ser alterado nem apagado no banco', async () => {
    await expect(
      db.$executeRawUnsafe(`UPDATE cryptoradar.setting_change SET changed_by = 'x'`),
    ).rejects.toThrow(/imutável/);
    await expect(db.$executeRawUnsafe(`DELETE FROM cryptoradar.setting_change`)).rejects.toThrow(
      /imutável/,
    );
  });

  it('CORS do painel aceita credenciais só da origem configurada', async () => {
    const pre = await app.request('/admin/status', {
      method: 'OPTIONS',
      headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'GET' },
    });
    expect(pre.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(pre.headers.get('access-control-allow-credentials')).toBe('true');
    const other = await app.request('/admin/status', {
      method: 'OPTIONS',
      headers: { Origin: 'https://malicioso.example', 'Access-Control-Request-Method': 'GET' },
    });
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('sair encerra a sessão', async () => {
    const out = await call('POST', '/auth/sign-out', {}, cookie);
    expect(out.res.status).toBe(200);
    expect((await call('GET', '/admin/me', undefined, cookie)).res.status).toBe(401);
  });
});
