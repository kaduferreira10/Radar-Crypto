import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { syntheticMeta } from '../testing/fixtures.ts';
import { renderAt } from '../testing/render.tsx';

// Dados SINTÉTICOS: conta e números fictícios, só para testar a tela.

type Reply = { status?: number; body: unknown };
type Handler = (init: RequestInit | undefined) => Reply;

function stub(routes: Record<string, Handler>) {
  const calls: {
    path: string;
    method: string;
    credentials?: RequestCredentials;
    body?: unknown;
  }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://test.local');
      calls.push({
        path: url.pathname,
        method: init?.method ?? 'GET',
        ...(init?.credentials ? { credentials: init.credentials } : {}),
        ...(typeof init?.body === 'string' ? { body: JSON.parse(init.body) as unknown } : {}),
      });
      const handler = routes[url.pathname + url.search] ?? routes[url.pathname];
      const res = handler
        ? handler(init)
        : { status: 404, body: { error: { code: 'NOT_FOUND', message: 'x' } } };
      return new Response(JSON.stringify(res.body), {
        status: res.status ?? 200,
        headers: { 'content-type': 'application/json' },
      });
    }),
  );
  return calls;
}

const meta = () => ({ body: syntheticMeta(new Date().toISOString()) });
const now = new Date().toISOString();
const ME = { id: 'u1', email: 'admin@exemplo.test', name: 'Admin Teste' };
const STATUS = {
  checkedAt: now,
  worker: { lastBeatAt: now, version: '0.0.0', running: true },
  lastRuns: [
    {
      strategy: 'DAY_TRADE',
      status: 'SUCCEEDED',
      startedAt: now,
      finishedAt: now,
      assetsTotal: 20,
      withDirection: 7,
      failed: 0,
    },
    {
      strategy: 'SWING_TRADE',
      status: null,
      startedAt: null,
      finishedAt: null,
      assetsTotal: 0,
      withDirection: 0,
      failed: 0,
    },
    {
      strategy: 'POSITION_TRADE',
      status: 'PARTIAL',
      startedAt: now,
      finishedAt: now,
      assetsTotal: 20,
      withDirection: 3,
      failed: 1,
    },
  ],
  openDataGaps: 2,
  database: { sizeBytes: 440 * 1_048_576, limitBytes: 500 * 1_048_576, usedPercent: 88 },
  aiUsage: null,
};
const UNIVERSE = {
  segment: 'CRYPTO',
  pendingClassification: ['XYZBUSDT'],
  active: {
    snapshotId: 2,
    selectedAt: now,
    criteriaVersion: '2.1.0',
    method: 'SPOT_ONLY',
    eligibleCount: 55,
    changes: {
      added: ['DDDUSDT'],
      removed: [{ spotSymbol: 'CCCUSDT', reason: 'LOW_VOLUME' }],
      kept: ['AAAUSDT'],
    },
    members: [
      {
        rank: 1,
        symbol: 'AAAUSDT',
        baseAsset: 'AAA',
        medianQuoteVolume: '9000000',
        perpetual: null,
      },
      {
        rank: 2,
        symbol: 'DDDUSDT',
        baseAsset: 'DDD',
        medianQuoteVolume: '2500000',
        perpetual: null,
      },
    ],
  },
  lastAttempt: {
    status: 'FAILED',
    startedAt: now,
    finishedAt: now,
    errorCode: 'UniverseChangeRejectedError',
    problems: ['apenas 12 elegíveis (mínimo 30)'],
  },
  nextScheduledAt: now,
};
const STOCK_UNIVERSE = {
  segment: 'TOKENIZED_STOCK',
  pendingClassification: ['XYZBUSDT'],
  active: null,
  lastAttempt: null,
  nextScheduledAt: now,
};
const VALUE = {
  mode: 'rules',
  aiModel: 'claude-haiku-5-5',
  aiMonthlyBudgetUsd: 10,
  aiPolicy: 'directional_only',
};
const SETTINGS = {
  interpretation: { value: VALUE, isDefault: true, updatedAt: null, updatedBy: null },
  ai: {
    available: false,
    reasons: ['A proposta 0004 (IA paga) ainda não foi aprovada.'],
    keyConfigured: false,
  },
  aiModels: [
    { id: 'claude-haiku-5-5', label: 'Haiku (mais barato)', costPerInterpretationUsd: 0.0007 },
    { id: 'claude-sonnet-5-5', label: 'Sonnet (equilíbrio)', costPerInterpretationUsd: 0.011 },
  ],
};

describe('Painel do administrador', () => {
  it('painel desligado no servidor mostra o aviso', async () => {
    stub({
      '/v1/meta': meta,
      '/admin/setup': () => ({
        status: 503,
        body: { error: { code: 'ADMIN_DISABLED', message: 'x' } },
      }),
    });
    renderAt('/admin');
    expect(await screen.findByText(/ainda não foi configurado no servidor/)).toBeTruthy();
  });

  it('primeiro acesso confere a senha antes de enviar', async () => {
    const calls = stub({
      '/v1/meta': meta,
      '/admin/setup': (init) =>
        init?.method === 'POST'
          ? { status: 201, body: { created: true } }
          : { body: { needed: true, codeConfigured: true } },
    });
    renderAt('/admin');
    await screen.findByText('Primeiro acesso');
    const fill = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fill('Código de primeiro acesso', 'codigo-sintetico-1234');
    fill('Seu nome', 'Admin');
    fill('E-mail', 'admin@exemplo.test');
    fill('Senha', 'senha-sintetica-longa');
    fill('Repita a senha', 'outra-senha-sintetica');
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText('As senhas não conferem.')).toBeTruthy();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);

    fill('Repita a senha', 'senha-sintetica-longa');
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')).toMatchObject({
      path: '/admin/setup',
      credentials: 'include',
      body: { code: 'codigo-sintetico-1234', email: 'admin@exemplo.test' },
    });
  });

  it('sem sessão mostra o login; erro de senha aparece em português', async () => {
    stub({
      '/v1/meta': meta,
      '/admin/setup': () => ({ body: { needed: false, codeConfigured: false } }),
      '/admin/me': () => ({
        status: 401,
        body: { error: { code: 'UNAUTHENTICATED', message: 'x' } },
      }),
      '/auth/sign-in/email': () => ({ status: 401, body: { code: 'INVALID', message: 'Invalid' } }),
    });
    renderAt('/admin');
    await screen.findByText('Entrar no painel');
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'a@exemplo.test' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'errada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('E-mail ou senha incorretos.')).toBeTruthy();
  });

  it('com sessão mostra saúde, resumos com IA bloqueada, gastos e histórico', async () => {
    const calls = stub({
      '/v1/meta': meta,
      '/admin/setup': () => ({ body: { needed: false, codeConfigured: false } }),
      '/admin/me': () => ({ body: ME }),
      '/admin/status': () => ({ body: STATUS }),
      '/admin/universe?segment=CRYPTO': () => ({ body: UNIVERSE }),
      '/admin/universe?segment=TOKENIZED_STOCK': () => ({ body: STOCK_UNIVERSE }),
      '/admin/settings': () => ({ body: SETTINGS }),
      '/admin/changes': () => ({ body: { items: [] } }),
      '/admin/settings/interpretation': () => ({ body: { changed: true } }),
    });
    renderAt('/admin');
    expect(await screen.findByText('Painel do administrador')).toBeTruthy();
    expect(await screen.findByText('Funcionando')).toBeTruthy();
    expect(screen.getByText(/440 MB de 500 MB/)).toBeTruthy();
    expect(screen.getByText(/Acima de 80%/)).toBeTruthy();
    expect(screen.getByText('nenhum ciclo ainda')).toBeTruthy();
    expect(screen.getByText(/1 com falha/)).toBeTruthy();
    expect(await screen.findByText(/2 moedas/)).toBeTruthy();
    expect(screen.getByText(/Futures indisponível nesta seleção/)).toBeTruthy();
    expect(screen.getByText('Entraram: DDDUSDT')).toBeTruthy();
    expect(screen.getByText('Saiu CCCUSDT: volume abaixo do mínimo')).toBeTruthy();
    expect(screen.getByText(/US\$ 2,5 mi\/dia/)).toBeTruthy();
    expect(screen.getByText(/apenas 12 elegíveis.*A lista atual continua valendo/)).toBeTruthy();
    // Ações tokenizadas: cartão próprio e aviso de par novo sem classificação (só nele).
    expect(await screen.findByText('Ações tokenizadas acompanhadas')).toBeTruthy();
    expect(screen.getByText(/O worker escolhe as ações/)).toBeTruthy();
    expect(screen.getAllByText(/1 par novo parece ação tokenizada/)).toHaveLength(1);
    expect(screen.getByText('XYZBUSDT')).toBeTruthy();
    expect(await screen.findByText(/Indisponível: A proposta 0004/)).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect((radios[1] as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText('IA desligada: nenhum gasto neste mês.')).toBeTruthy();
    expect(screen.getByText('Nenhuma alteração ainda.')).toBeTruthy();

    const save = screen.getByRole('button', { name: 'Salvar alterações' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Teto de gasto mensal/), { target: { value: '25' } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    expect(calls.find((c) => c.method === 'PUT')).toMatchObject({
      path: '/admin/settings/interpretation',
      credentials: 'include',
      body: { ...VALUE, aiMonthlyBudgetUsd: 25 },
    });
  });
});
