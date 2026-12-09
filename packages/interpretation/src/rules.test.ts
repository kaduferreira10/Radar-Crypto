import { describe, expect, it } from 'vitest';
import { findForbiddenTerm } from './guard.ts';
import { interpretByRules } from './rules.ts';
import type { InterpretationInput } from './types.ts';

// Entradas SINTÉTICAS (formato idêntico ao gravado pelo motor).
const SIGNALS = [-1, -0.5, 0, 0.5, 1] as const;
const IDS = [
  'trend_stack',
  'trend_long',
  'trend_cross',
  'trend_short',
  'rsi_zone',
  'macd_hist',
  'bb_position',
  'volume_confirm',
  'level_room',
  'oi_price',
  'funding_extreme',
];
const values = {
  close: 110,
  ema9: 108,
  ema21: 105,
  ema50: 100,
  ema200: 90,
  sma50: 99,
  sma200: 91,
  rsi: 61.25,
  histogram: 1.5,
  previousHistogram: 1.2,
  percentB: 0.8,
  relativeVolume: 1.7,
  support: 95.5,
  resistance: 130,
  ratio: 1.66,
  oiChange24h: 0.042,
  priceChange24h: 0.021,
  fundingMean: 0.0001,
};

const base = (over: Partial<InterpretationInput> = {}): InterpretationInput => ({
  strategy: 'SWING_TRADE',
  status: 'COMPLETE',
  direction: 'BULLISH',
  score: 62,
  coverage: 83,
  flags: ['sem_derivativos', 'sobrecomprado:1d'],
  factors: [
    { id: 'trend_stack', tf: '1d', signal: 1, values },
    { id: 'rsi_zone', tf: '4h', signal: -1, values: { rsi: 40.5 } },
    { id: 'macd_hist', tf: '1d', signal: 0, values },
    {
      id: 'level_room',
      tf: '1d',
      signal: null,
      values: { support: null, resistance: null, ratio: null },
    },
  ],
  ...over,
});

describe('resumo por regras', () => {
  it('separa evidências a favor, contra, neutras e limitações', () => {
    const out = interpretByRules(base());
    expect(out.summary).toBe(
      'Horizonte semanal: leitura positiva dos indicadores técnicos, com alinhamento 62/100. Descreve dados passados, não indica o que fazer. ' +
        'De 3 fatores com dados, 1 é positivo, 1 é negativo e 1 é neutro.',
    );
    expect(out.supporting).toEqual([
      'Médias de 21 e 50 (1d): preço (110) acima da EMA 21 (105), e a EMA 21 acima da EMA 50 (100).',
    ]);
    expect(out.opposing).toEqual([
      'RSI (4h): 40,5, na faixa de 30 a 45, que conta como negativo no score.',
    ]);
    expect(out.neutral).toEqual(['MACD (1d): histograma zerado.']);
    expect(out.limitations).toEqual([
      'Cobertura de 83%: parte dos fatores não tinha dados.',
      'Suporte e resistência (1d): indisponível nesta análise.',
      'Sem dados de derivativos (mercado futuro) nesta análise.',
      'Alertas: RSI em sobrecompra (1d).',
    ]);
  });

  it('explica a ausência de direção', () => {
    expect(interpretByRules(base({ status: 'STALE', direction: null })).summary).toContain(
      'sem leitura publicada, porque os dados estão desatualizados',
    );
    expect(
      interpretByRules(base({ status: 'INSUFFICIENT_DATA', direction: null, coverage: 50 }))
        .summary,
    ).toContain('só 50% do peso dos fatores tinha dados (mínimo 60%)');
    expect(interpretByRules(base({ direction: 'NEUTRAL', score: -12 })).summary).toContain(
      'evidências divididas. O alinhamento de 12/100 fica abaixo do mínimo de 30',
    );
  });

  it('é determinístico', () => {
    expect(interpretByRules(base())).toEqual(interpretByRules(base()));
  });

  it('nenhuma combinação de fator e sinal gera termo proibido', () => {
    for (const id of IDS)
      for (const signal of SIGNALS)
        for (const direction of ['BULLISH', 'BEARISH', 'NEUTRAL'] as const) {
          const out = interpretByRules(
            base({
              direction,
              score: direction === 'BEARISH' ? -50 : 50,
              factors: [{ id, tf: '1d', signal, values }],
            }),
          );
          expect(findForbiddenTerm(out), `${id} ${signal}`).toBeNull();
        }
  });

  it('o guarda detecta termos proibidos', () => {
    const out = {
      summary: 'Recomendamos comprar agora',
      supporting: [],
      opposing: [],
      neutral: [],
      limitations: [],
    };
    expect(findForbiddenTerm(out)).toBe('Recomendamos');
  });
});
