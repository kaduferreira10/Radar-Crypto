import { describe, expect, it } from 'vitest';
import type { CandleTuple, Factor, HistoryItem, RadarItem } from './api.ts';
import {
  bandStats,
  changeOf,
  checksPerStrategy,
  flowContext,
  forwardSamples,
  levelPosition,
  marketBreadth,
  MIN_SAMPLE,
  publishesDirection,
  quantile,
  relativeToBtc,
  reproduceScore,
  riskContext,
  toBars,
  volumeContext,
} from './analytics.ts';

// ⚠️ Dados SINTÉTICOS: só exercitam as contas, não representam mercado real.

const item = (
  direction: RadarItem['direction'],
  score: number | null,
  change: string | null = null,
): RadarItem => ({
  symbol: `X${Math.random()}`,
  baseAsset: 'X',
  tickSize: null,
  asOf: '2026-06-01T00:00:00.000Z',
  status: direction ? 'COMPLETE' : 'STALE',
  direction,
  score,
  strength: score === null ? null : Math.abs(score),
  coverage: 80,
  flags: [],
  price:
    change === null
      ? null
      : { last: '1', candleOpenTime: '2026-06-01T00:00:00.000Z', change24hPercent: change },
});

const candle = (day: number, close: number, volume = 100, interval = 86_400_000): CandleTuple => [
  new Date(Date.UTC(2026, 0, 1) + day * interval).toISOString(),
  String(close),
  String(close * 1.01),
  String(close * 0.99),
  String(close),
  String(volume),
];

describe('ações tokenizadas', () => {
  it('só criptomoedas publicam direção', () => {
    expect(publishesDirection('CRYPTO')).toBe(true);
    expect(publishesDirection('TOKENIZED_STOCK')).toBe(false);
  });
});

describe('regime de mercado', () => {
  it('60% numa direção define o regime; abaixo disso, leitura mista', () => {
    const bull = marketBreadth([
      ...Array.from({ length: 6 }, () => item('BULLISH', 50, '2')),
      ...Array.from({ length: 4 }, () => item('BEARISH', -40, '-1')),
    ]);
    expect(bull.label).toBe('Predomínio positivo');
    expect(bull.counts.BULLISH).toBe(6);
    expect(bull.medianChange24h).toBe(2);
    const mixed = marketBreadth([
      ...Array.from({ length: 5 }, () => item('BULLISH', 50)),
      ...Array.from({ length: 5 }, () => item('BEARISH', -50)),
    ]);
    expect(mixed.label).toBe('Leitura mista');
  });

  it('com menos da metade dos ativos com direção, a leitura é incompleta', () => {
    expect(marketBreadth([item('BULLISH', 50), item(null, 10), item(null, 5)]).label).toBe(
      'Leitura incompleta',
    );
  });
});

describe('conferência do score', () => {
  const f = (id: string, tf: '1d' | '4h', signal: number | null, weight: number): Factor => ({
    id,
    tf,
    signal,
    weight,
    values: {},
  });

  it('refaz a conta da metodologia: média ponderada por timeframe, 0,6/0,4 e arredondamento', () => {
    const factors = [
      f('trend_stack', '1d', 1, 0.0875),
      f('rsi_zone', '1d', -0.5, 0.125),
      f('level_room', '1d', null, 0.2),
      f('trend_stack', '4h', 1, 0.0875),
    ];
    const r = reproduceScore(factors, '1d', '4h', { principal: 0.6, trigger: 0.4 });
    // principal = (0,0875 − 0,0625) / 0,2125 ≈ 0,1176; gatilho = 1.
    expect(r.principal.score).toBeCloseTo(0.025 / 0.2125, 6);
    expect(r.score).toBe(Math.round(100 * (0.6 * (0.025 / 0.2125) + 0.4)));
    expect(r.coverage).toBe(
      Math.round((100 * (0.6 * 0.2125 + 0.4 * 0.0875)) / (0.6 * 0.4125 + 0.4 * 0.0875)),
    );
    expect(r.principal.withData).toBe(2);
    expect(r.principal.checks).toBe(3);
  });

  it('conta as verificações por estratégia a partir da configuração (22 no Swing, 20 nos outros)', () => {
    const categories = {
      trend: { factors: ['a', 'b', 'c', 'd'] },
      momentum: { factors: ['e', 'f'] },
      volatility: { factors: ['g'] },
      volume: { factors: ['h'] },
      levels: { factors: ['i'] },
      derivatives: { factors: ['j', 'k'] },
    };
    const deriv = ['1h', '4h', '1d'];
    expect(checksPerStrategy(categories, deriv, ['1d', '4h'])).toBe(22);
    expect(checksPerStrategy(categories, deriv, ['1h', '15m'])).toBe(20);
    expect(checksPerStrategy(categories, deriv, ['1w', '1d'])).toBe(20);
  });
});

describe('mudanças', () => {
  const h = (asOf: string, score: number, direction: HistoryItem['direction']): HistoryItem => ({
    asOf,
    status: 'COMPLETE',
    direction,
    score,
    coverage: 80,
  });

  it('compara com a análise anterior ou com a mais próxima antes do período', () => {
    const items = [
      h('2026-06-03T00:00:00.000Z', 40, 'BULLISH'),
      h('2026-06-02T12:00:00.000Z', 20, 'NEUTRAL'),
      h('2026-06-01T00:00:00.000Z', -35, 'BEARISH'),
    ];
    const last = changeOf(items)!;
    expect(last.delta).toBe(20);
    expect(last.directionChanged).toBe(true);
    const day = changeOf(items, 24 * 3600_000)!;
    expect(day.previous?.asOf).toBe('2026-06-01T00:00:00.000Z');
    expect(day.delta).toBe(75);
    expect(changeOf([items[0]!])!.previous).toBeNull();
  });
});

describe('calibração', () => {
  it('usa o último candle fechado na hora da análise e o fechamento N candles depois', () => {
    const candles = Array.from({ length: 20 }, (_, d) => candle(d, 100 + d));
    // Análise no fechamento do candle 2 (abertura dia 2 + 1 dia).
    const asOf = new Date(Date.UTC(2026, 0, 4)).toISOString();
    const { samples, pending } = forwardSamples(
      'AAAUSDT',
      [
        { asOf, status: 'COMPLETE', direction: 'BULLISH', score: 45, coverage: 80 },
        {
          asOf: new Date(Date.UTC(2026, 0, 19)).toISOString(),
          status: 'COMPLETE',
          direction: 'BULLISH',
          score: 45,
          coverage: 80,
        },
        { asOf, status: 'STALE', direction: null, score: 10, coverage: 40 },
      ],
      candles,
      '1d',
    );
    expect(samples).toHaveLength(1);
    expect(samples[0]!.forwardReturn).toBeCloseTo((109 / 102 - 1) * 100, 8);
    expect(pending).toBe(1);
  });

  it('não mostra estatística abaixo da amostra mínima e inclui pior e melhor caso', () => {
    const few = bandStats([{ symbol: 'A', asOf: 'x', score: 70, forwardReturn: 5 }]);
    expect(few.find((b) => b.id === 'b5')).toMatchObject({ n: 1, median: null });
    const many = bandStats(
      Array.from({ length: MIN_SAMPLE }, (_, i) => ({
        symbol: i % 2 ? 'A' : 'B',
        asOf: 'x',
        score: 35,
        forwardReturn: i - 5,
      })),
    );
    const band = many.find((b) => b.id === 'b4')!;
    expect(band.n).toBe(MIN_SAMPLE);
    expect(band.assets).toBe(2);
    expect(band.worst).toBe(-5);
    expect(band.best).toBe(MIN_SAMPLE - 6);
    expect(band.median).toBe(
      quantile(
        Array.from({ length: MIN_SAMPLE }, (_, i) => i - 5),
        0.5,
      ),
    );
  });
});

describe('contexto do ativo', () => {
  it('drawdown, variação e posição em relação aos níveis do motor', () => {
    const closes = [100, 110, 120, 90, 95, 100, 105, 108, 109, 110, 111, 112, 113, 114, 115, 116];
    const bars = toBars(closes.map((c, d) => candle(d, c)));
    const risk = riskContext(bars);
    expect(risk.maxDrawdown).toBeCloseTo(-25, 8);
    expect(risk.change).toBeCloseTo(16, 8);
    expect(levelPosition(bars, 100, 115.5)).toBe('fechou acima da resistência');
    expect(levelPosition(bars, 100, 113)).toBe('acima da resistência');
    expect(levelPosition(bars, 100, 120)).toBe('entre suporte e resistência');
    expect(levelPosition(bars, null, null)).toBe('sem níveis');
  });

  it('volume anormal pela mediana e fluxo OBV contra o preço', () => {
    const bars = toBars([
      ...Array.from({ length: 20 }, (_, d) => candle(d, 100 + d, 100)),
      candle(20, 130, 350),
    ]);
    expect(volumeContext(bars)).toMatchObject({ ratio: 3.5, label: 'Volume bem acima do usual' });
    expect(flowContext(bars)).toMatchObject({ obvRising: true, priceRising: true, agrees: true });
  });

  it('beta e desempenho relativo contra o BTC com candles alinhados', () => {
    const btc = toBars(
      Array.from({ length: 30 }, (_, d) => candle(d, 100 * (1 + 0.01 * Math.sin(d)))),
    );
    const twice = toBars(
      Array.from({ length: 30 }, (_, d) => candle(d, 100 * (1 + 0.02 * Math.sin(d)))),
    );
    const r = relativeToBtc(twice, btc)!;
    expect(r.beta).toBeGreaterThan(1.8);
    expect(r.beta).toBeLessThan(2.2);
  });
});
