import { TOKENIZED_STOCK_DISCLAIMER } from '@cryptoradar/core';
import { fireEvent, screen } from '@testing-library/react';
import { PREFERENCES_KEY } from '../lib/preferences.ts';
import { describe, expect, it, vi } from 'vitest';
import {
  stubApi,
  syntheticAsset,
  syntheticCandles,
  syntheticHistory,
  syntheticMeta,
} from '../testing/fixtures.ts';
import { renderAt } from '../testing/render.tsx';

// Canvas não existe no jsdom: os gráficos são substituídos por marcadores que
// expõem as props recebidas (níveis do motor, intervalo).
vi.mock('../components/charts.tsx', () => ({
  CandleChart: (p: { interval: string; support: number | null; resistance: number | null }) => (
    <div data-testid="candle-chart">
      {p.interval}|{String(p.support)}|{String(p.resistance)}
    </div>
  ),
  ScoreHistoryChart: (p: { items: unknown[]; threshold: number }) => (
    <div data-testid="score-chart">
      {p.items.length}|{p.threshold}
    </div>
  ),
}));

const routes = () => ({
  '/v1/meta': () => ({ body: syntheticMeta(new Date().toISOString()) }),
  '/v1/assets/AAAUSDT': () => ({ body: syntheticAsset() }),
  '/v1/assets/AAAUSDT/history': () => ({ body: syntheticHistory() }),
  '/v1/assets/AAAUSDT/candles': () => ({ body: syntheticCandles() }),
});

describe('Ativo', () => {
  it('mostra cartões, gráfico do timeframe principal com os níveis do motor e fatores', async () => {
    const calls = stubApi(routes());
    renderAt('/ativo/AAAUSDT?estrategia=swing');
    expect(await screen.findByText('Alinhamento 62/100 · Positivo')).toBeTruthy();
    expect(screen.getByLabelText('Aviso informativo')).toBeTruthy();
    // Swing ⇒ principal 1d; suporte do fator level_room; resistência indisponível.
    expect((await screen.findByTestId('candle-chart')).textContent).toBe('1d|95.5|null');
    expect(calls).toContain('/v1/assets/AAAUSDT/candles?interval=1d&limit=600');
    expect((await screen.findByTestId('score-chart')).textContent).toBe('2|30');
    // Fatores agrupados por categoria, com indisponível explícito.
    expect(screen.getByText('Tendência')).toBeTruthy();
    expect(screen.getByText('Suporte e resistência')).toBeTruthy();
    expect(screen.getByText('Indisponível')).toBeTruthy();
    expect(screen.getAllByText('Sem análise ainda.')).toHaveLength(2);
    // Leitura geral: só a contagem dos sinais publicados.
    expect(screen.getByText('Leitura geral · Semanal')).toBeTruthy();
    expect(screen.getByText('Concordância entre horizontes')).toBeTruthy();
    expect(screen.getByText('110,10')).toBeTruthy();
    // Resumo automático por regras, rotulado como "sem IA".
    expect(screen.getByText('Swing (horizonte semanal): resumo sintético de teste.')).toBeTruthy();
    expect(screen.getByText(/montado por regras fixas .* \(sem IA\)/)).toBeTruthy();
    expect(screen.queryByText('Contra')).toBeNull();
  });

  it('ativo fora do radar ⇒ mensagem clara', async () => {
    stubApi({ '/v1/meta': routes()['/v1/meta'] });
    renderAt('/ativo/ZZZUSDT');
    expect((await screen.findByRole('alert')).textContent).toContain('não faz parte do radar');
  });

  it('ação tokenizada mostra o aviso próprio além do aviso informativo', async () => {
    stubApi({
      ...routes(),
      '/v1/assets/AAAUSDT': () => ({
        body: {
          ...syntheticAsset(),
          assetClass: 'TOKENIZED_STOCK',
          assetDisclaimer: TOKENIZED_STOCK_DISCLAIMER,
        },
      }),
    });
    renderAt('/ativo/AAAUSDT?estrategia=day');
    expect(await screen.findByText(TOKENIZED_STOCK_DISCLAIMER)).toBeTruthy();
    expect(screen.getAllByLabelText('Aviso informativo')).toHaveLength(2);
    // Favorito guardado com a seção da ação (proposta 0010).
    fireEvent.click(screen.getByRole('button', { name: 'Marcar AAA como favorito' }));
    expect(JSON.parse(window.localStorage.getItem(PREFERENCES_KEY)!)).toMatchObject({
      favorites: [{ symbol: 'AAAUSDT', assetClass: 'TOKENIZED_STOCK' }],
    });
  });

  it('no celular mostra cada fator como cartão, com os valores sob demanda', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      stubApi(routes());
      renderAt('/ativo/AAAUSDT?estrategia=swing');
      await screen.findByText('Alinhamento 62/100 · Positivo');
      expect(screen.getAllByText('Ver valores usados').length).toBeGreaterThan(0);
      expect(screen.getByText('Indisponível')).toBeTruthy();
      expect(screen.getByText('110,10')).toBeTruthy();
      // Resumo: texto principal visível, listas recolhidas com a contagem.
      expect(
        screen.getByText('Swing (horizonte semanal): resumo sintético de teste.'),
      ).toBeTruthy();
      const favor = screen.getByLabelText('A favor da leitura');
      expect(favor.tagName).toBe('DETAILS');
      expect(favor.hasAttribute('open')).toBe(false);
    } finally {
      window.matchMedia = original;
    }
  });
});
