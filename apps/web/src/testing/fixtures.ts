import { INFORMATIONAL_DISCLAIMER } from '@cryptoradar/core';
import { vi } from 'vitest';

/**
 * ⚠️ DADOS SINTÉTICOS, só para testes de componentes. Os símbolos são fictícios
 * (AAA, BBB, CCC) e os números não representam mercado real.
 */
export const SYNTHETIC_NOW = Date.UTC(2026, 5, 1, 12, 3);

export const syntheticMeta = (lastHeartbeatAt: string | null) => ({
  disclaimer: INFORMATIONAL_DISCLAIMER,
  engine: {
    version: '1.0.0',
    configHash: 'f'.repeat(64),
    registeredAt: '2026-06-01T00:00:00.000Z',
    config: {
      timeframeWeights: { principal: 0.6, trigger: 0.4 },
      categories: {
        trend: { weight: 0.35, factors: ['trend_stack'] },
        levels: { weight: 0.2, factors: ['level_room'] },
      },
      derivativesIntervals: ['1h', '4h', '1d'],
      thresholds: {
        direction: 30,
        minCoverage: 60,
        rsi: { bullishFrom: 55, bearishTo: 45, overbought: 70, oversold: 30 },
        relativeVolume: 1.5,
        levelRoom: { bullish: 1.5, bearish: 0.67 },
        oiChange24h: 0.03,
      },
      candlesPerTimeframe: 500,
    },
  },
  strategies: [
    { id: 'DAY_TRADE', horizon: 'DAILY', principal: '1h', trigger: '15m' },
    { id: 'SWING_TRADE', horizon: 'WEEKLY', principal: '1d', trigger: '4h' },
    { id: 'POSITION_TRADE', horizon: 'MONTHLY', principal: '1w', trigger: '1d' },
  ],
  worker: { lastHeartbeatAt },
});

const price = (last: string, change: string | null) => ({
  last,
  candleOpenTime: '2026-06-01T11:45:00.000Z',
  change24hPercent: change,
});

export const syntheticRadar = (strategy = 'SWING_TRADE') => ({
  disclaimer: INFORMATIONAL_DISCLAIMER,
  strategy,
  horizon: 'WEEKLY',
  engineVersion: '1.0.0',
  items: [
    {
      symbol: 'AAAUSDT',
      baseAsset: 'AAA',
      tickSize: '0.01',
      asOf: '2026-06-01T00:02:00.000Z',
      status: 'COMPLETE',
      direction: 'BULLISH',
      score: 62,
      strength: 62,
      coverage: 83,
      flags: ['sem_derivativos', 'sobrecomprado:1d'],
      price: price('64250.5', '2.35'),
    },
    {
      symbol: 'BBBUSDT',
      baseAsset: 'BBB',
      tickSize: '0.00000100',
      asOf: '2026-06-01T00:02:00.000Z',
      status: 'COMPLETE',
      direction: 'BEARISH',
      score: -41,
      strength: 41,
      coverage: 73,
      flags: [],
      price: price('0.0123', '-1.5'),
    },
    {
      symbol: 'CCCUSDT',
      baseAsset: 'CCC',
      tickSize: null,
      asOf: '2026-05-31T00:02:00.000Z',
      status: 'STALE',
      direction: null,
      score: 10,
      strength: 10,
      coverage: 50,
      flags: ['dados_desatualizados:1d'],
      price: null,
    },
  ],
});

const factor = (
  id: string,
  tf: string,
  signal: number | null,
  values: Record<string, number | null>,
) => ({
  id,
  tf,
  signal,
  weight: 0.0875,
  values,
});

const detail = (score: number) => ({
  asOf: '2026-06-01T00:02:00.000Z',
  horizon: 'WEEKLY',
  status: 'COMPLETE',
  direction: 'BULLISH',
  score,
  strength: Math.abs(score),
  coverage: 83,
  flags: ['sem_derivativos'],
  factors: [
    factor('trend_stack', '1d', 1, { close: 110, ema21: 105, ema50: 100 }),
    factor('level_room', '1d', null, { support: 95.5, resistance: null, ratio: null }),
    factor('rsi_zone', '4h', 1, { rsi: 61.2 }),
  ],
  dataWindow: {},
  context: {},
  summary: {
    kind: 'rules',
    version: '1.0.0',
    summary: 'Swing (horizonte semanal): resumo sintético de teste.',
    supporting: ['Fator sintético a favor.'],
    opposing: [],
    neutral: [],
    limitations: ['Limitação sintética.'],
  },
});

export const syntheticAsset = () => ({
  disclaimer: INFORMATIONAL_DISCLAIMER,
  symbol: 'AAAUSDT',
  baseAsset: 'AAA',
  quoteAsset: 'USDT',
  tickSize: '0.01',
  engineVersion: '1.0.0',
  price: price('110.1', '10.12'),
  analyses: { DAY_TRADE: null, SWING_TRADE: detail(62), POSITION_TRADE: null },
});

export const syntheticHistory = () => ({
  disclaimer: INFORMATIONAL_DISCLAIMER,
  symbol: 'AAAUSDT',
  strategy: 'SWING_TRADE',
  engineVersion: '1.0.0',
  items: [
    {
      asOf: '2026-06-01T00:02:00.000Z',
      status: 'COMPLETE',
      direction: 'BULLISH',
      score: 62,
      coverage: 83,
    },
    {
      asOf: '2026-05-31T00:02:00.000Z',
      status: 'COMPLETE',
      direction: 'BEARISH',
      score: -40,
      coverage: 83,
    },
  ],
});

export const syntheticCandles = () => ({
  symbol: 'AAAUSDT',
  interval: '1d',
  source: 'SINTÉTICO',
  items: [['2026-05-31T00:00:00.000Z', '100', '112', '99', '110.1', '1000']],
});

/** fetch falso: responde por rota; registra as URLs pedidas. */
export function stubApi(routes: Record<string, () => { status?: number; body: unknown }>) {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), 'http://test.local');
    calls.push(url.pathname + url.search);
    const key = Object.keys(routes).find((k) => url.pathname === k);
    const res = key ? routes[key]!() : { status: 404, body: { error: { code: 'NOT_FOUND' } } };
    return new Response(JSON.stringify(res.body), {
      status: res.status ?? 200,
      headers: { 'content-type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}
