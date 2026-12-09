import { TOKENIZED_STOCK_DISCLAIMER } from '@cryptoradar/core';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  stubApi,
  syntheticAsset,
  syntheticCandles,
  syntheticHistory,
  syntheticMeta,
  syntheticRadar,
} from '../testing/fixtures.ts';
import { renderAt } from '../testing/render.tsx';

// ⚠️ Dados SINTÉTICOS (ver testing/fixtures.ts). Canvas não existe no jsdom.
vi.mock('../components/charts.tsx', () => ({
  CandleChart: () => <div data-testid="candle-chart" />,
  ScoreHistoryChart: () => <div data-testid="score-chart" />,
}));

const meta = () => ({ body: syntheticMeta(new Date().toISOString()) });
const history = (symbol: string) => () => ({ body: { ...syntheticHistory(), symbol } });

describe('Radar: leituras derivadas', () => {
  it('ações tokenizadas mostram só dados brutos, sem direção nem alinhamento', async () => {
    stubApi({
      '/v1/meta': meta,
      '/v1/radar': () => ({
        body: {
          ...syntheticRadar(),
          assetClass: 'TOKENIZED_STOCK',
          assetDisclaimer: TOKENIZED_STOCK_DISCLAIMER,
        },
      }),
    });
    renderAt('/?secao=acoes');
    expect(await screen.findByText('Só dados brutos.')).toBeTruthy();
    expect(await screen.findByText('AAAUSDT')).toBeTruthy();
    expect(screen.queryByText('Positivo')).toBeNull();
    expect(screen.queryByText('Negativo')).toBeNull();
    expect(screen.queryByRole('meter')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Negativo' })).toBeNull();
  });

  it('o mapa ativo × estratégia mostra as três leituras e leva ao ativo', async () => {
    stubApi({ '/v1/meta': meta, '/v1/radar': () => ({ body: syntheticRadar() }) });
    renderAt('/?visao=mapa');
    const table = await screen.findByRole('table', { name: 'Mapa ativo × horizonte' });
    const header = within(table)
      .getAllByRole('columnheader')
      .map((c) => c.textContent);
    expect(header.join('|')).toMatch(/Diário.*Semanal.*Mensal/);
    const links = await within(table).findAllByRole('link', { name: /AAA/ });
    expect(links.some((l) => l.getAttribute('href')?.startsWith('/ativo/AAAUSDT'))).toBe(true);
  });
});

describe('Mudanças', () => {
  it('compara com a análise anterior e põe as viradas de direção primeiro', async () => {
    stubApi({
      '/v1/meta': meta,
      '/v1/radar': () => ({ body: syntheticRadar() }),
      '/v1/assets/AAAUSDT/history': history('AAAUSDT'),
      '/v1/assets/BBBUSDT/history': () => ({
        body: {
          ...syntheticHistory(),
          symbol: 'BBBUSDT',
          items: [
            { ...syntheticHistory().items[1]!, asOf: '2026-06-01T00:02:00.000Z', score: -41 },
            { ...syntheticHistory().items[1]!, score: -35 },
          ],
        },
      }),
      '/v1/assets/CCCUSDT/history': history('CCCUSDT'),
    });
    renderAt('/mudancas?direcao=mudou');
    const rows = await screen.findAllByRole('row');
    const text = rows.map((r) => r.textContent ?? '').join('\n');
    expect(text).toContain('AAA');
    // BBB não mudou de direção: fica fora com o filtro ativo.
    expect(text).not.toContain('BBB');
    expect(screen.getAllByLabelText('score subiu 102 pontos')).toHaveLength(2); // AAA e CCC
  });
});

describe('Calibração', () => {
  it('com pouca amostra, mostra "amostra insuficiente" em vez de números', async () => {
    stubApi({
      '/v1/meta': meta,
      '/v1/radar': () => ({ body: syntheticRadar() }),
      '/v1/assets/AAAUSDT/history': history('AAAUSDT'),
      '/v1/assets/BBBUSDT/history': history('BBBUSDT'),
      '/v1/assets/CCCUSDT/history': history('CCCUSDT'),
      '/v1/assets/AAAUSDT/candles': () => ({ body: syntheticCandles() }),
      '/v1/assets/BBBUSDT/candles': () => ({ body: syntheticCandles() }),
      '/v1/assets/CCCUSDT/candles': () => ({ body: syntheticCandles() }),
    });
    renderAt('/calibracao');
    expect((await screen.findAllByText('Amostra insuficiente (mínimo 20 análises).')).length).toBe(
      5,
    );
    expect(screen.getByText('Resultados passados não garantem', { exact: false })).toBeTruthy();
    expect(screen.queryByText('Exportar amostra (CSV)')).toBeNull();
  });
});

describe('Comparar', () => {
  it('põe os ativos lado a lado com as leituras por estratégia', async () => {
    stubApi({
      '/v1/meta': meta,
      '/v1/radar': () => ({ body: syntheticRadar() }),
      '/v1/assets/AAAUSDT': () => ({ body: syntheticAsset() }),
      '/v1/assets/AAAUSDT/candles': () => ({ body: syntheticCandles() }),
    });
    renderAt('/comparar?ativos=AAAUSDT');
    const table = await screen.findByRole('table', { name: 'Comparação de ativos' });
    expect(await within(table).findByText('110,10')).toBeTruthy();
    expect(within(table).getByRole('button', { name: 'Tirar AAAUSDT da comparação' })).toBeTruthy();
  });
});

describe('Dados abertos', () => {
  it('publica a versão do motor, o hash e os endpoints', async () => {
    stubApi({ '/v1/meta': meta });
    renderAt('/dados');
    expect(await screen.findByText(`SHA-256 ${'f'.repeat(64)}`)).toBeTruthy();
    expect(screen.getByText('GET /v1/meta')).toBeTruthy();
  });
});

describe('Ativo: conferir o cálculo', () => {
  it('refaz a conta com os fatores exibidos e diz se confere', async () => {
    const asset = syntheticAsset();
    // principal 1d: trend_stack +1 (level_room sem dado) ⇒ 1; gatilho 4h: rsi +1 ⇒ 1.
    // score = 100; cobertura = (0,6·0,0875 + 0,4·0,0875) ÷ (0,6·0,175 + 0,4·0,0875) ⇒ 63.
    const swing = { ...asset.analyses.SWING_TRADE, score: 100, strength: 100, coverage: 63 };
    stubApi({
      '/v1/meta': meta,
      '/v1/assets/AAAUSDT': () => ({
        body: { ...asset, analyses: { ...asset.analyses, SWING_TRADE: swing } },
      }),
      '/v1/assets/AAAUSDT/history': history('AAAUSDT'),
      '/v1/assets/AAAUSDT/candles': () => ({ body: syntheticCandles() }),
    });
    renderAt('/ativo/AAAUSDT?estrategia=swing');
    const summary = await screen.findByText('Conferir o cálculo');
    fireEvent.click(summary);
    expect(screen.getByText('confere com o score publicado')).toBeTruthy();
  });
});

describe('Linguagem', () => {
  // A interface descreve evidências; nunca sugere operar.
  const sources = import.meta.glob(['../**/*.tsx', '../lib/*.ts', '!../**/*.test.*'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>;
  const forbidden = [
    /oportunidades? de compra/i,
    /melhores para comprar/i,
    /ponto de entrada/i,
    /\balvo de preço\b/i,
    /sinal de (compra|venda)/i,
    /\bcompre\b|\bvenda agora\b/i,
    /lucro garantido/i,
    // Produto informativo: "dados" e "monitoramento", nunca "sinais" ou "oportunidades".
    /\bsinais\b/i,
    /\boportunidades?\b/i,
    /alta provável|baixa provável/i,
    // Setas de direção sugerem para onde o preço vai; o score usa +, − e =.
    /\b(ArrowUpRight|ArrowDownRight|TrendingUp|TrendingDown)\b/,
  ];

  it('nenhum texto da interface usa linguagem de recomendação', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(10);
    for (const [file, raw] of Object.entries(sources)) {
      // Comentários podem citar os termos proibidos justamente para proibi-los.
      const text = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      for (const re of forbidden) expect(`${file}: ${re.test(text)}`).toBe(`${file}: false`);
    }
  });
});
