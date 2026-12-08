import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TOKENIZED_STOCK_DISCLAIMER } from '@cryptoradar/core';
import { PREFERENCES_KEY } from '../lib/preferences.ts';
import { stubApi, syntheticMeta, syntheticRadar } from '../testing/fixtures.ts';
import { renderAt } from '../testing/render.tsx';

// Dados SINTÉTICOS (ver testing/fixtures.ts).
const freshBeat = () => new Date().toISOString();

describe('Radar', () => {
  it('lista com direção primeiro e os sem direção no fim, com o motivo', async () => {
    stubApi({
      '/v1/meta': () => ({ body: syntheticMeta(freshBeat()) }),
      '/v1/radar': () => ({ body: syntheticRadar() }),
    });
    renderAt('/');
    const rows = await screen.findAllByRole('row');
    const text = rows.map((r) => r.textContent ?? '');
    const iAAA = text.findIndex((t) => t.includes('AAAUSDT'));
    const iSep = text.findIndex((t) => t.includes('Sem direção publicada'));
    const iCCC = text.findIndex((t) => t.includes('CCCUSDT'));
    expect(iAAA).toBeGreaterThan(0);
    expect(iSep).toBeGreaterThan(iAAA);
    expect(iCCC).toBeGreaterThan(iSep);
    expect(text[iCCC]).toContain('Sem direção: Dados desatualizados');

    const aaa = rows[iAAA]!;
    expect(within(aaa).getByText('Alta')).toBeTruthy();
    expect(within(aaa).getByText('62/100')).toBeTruthy();
    expect(within(aaa).getByText('64.250,50')).toBeTruthy(); // tickSize 0.01
    expect(within(aaa).getByText('12:00 UTC', { exact: false })).toBeTruthy(); // fechamento 15m
    expect(within(aaa).getByText('RSI sobrecomprado (1d)')).toBeTruthy();
    expect(within(aaa).getByRole('meter').getAttribute('aria-valuenow')).toBe('62');
  });

  it('mostra o panorama só com contagens dos dados publicados e os maiores alinhamentos', async () => {
    stubApi({
      '/v1/meta': () => ({ body: syntheticMeta(freshBeat()) }),
      '/v1/radar': () => ({ body: syntheticRadar() }),
    });
    renderAt('/');
    const panorama = await screen.findByRole('region', { name: 'Panorama' });
    const count = (label: string) =>
      within(panorama).getByText(label, { selector: 'dt' }).closest('div')?.querySelector('dd')
        ?.textContent;
    expect(count('Em alta')).toBe('1');
    expect(count('Em baixa')).toBe('1');
    expect(count('Sem direção')).toBe('1');
    expect(within(panorama).getByText('Não é recomendação.', { exact: false })).toBeTruthy();
    const link = within(panorama).getByRole('link', { name: /AAA/ });
    expect(link.getAttribute('href')).toBe('/ativo/AAAUSDT?estrategia=swing');
  });

  it('no celular mostra um cartão por ativo em vez da tabela', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      stubApi({
        '/v1/meta': () => ({ body: syntheticMeta(freshBeat()) }),
        '/v1/radar': () => ({ body: syntheticRadar() }),
      });
      renderAt('/');
      const list = await screen.findByRole('list', { name: 'Ativos' });
      expect(within(list).getByText('AAAUSDT')).toBeTruthy();
      expect(within(list).getByText('62/100')).toBeTruthy();
      expect(screen.getByRole('list', { name: 'Ativos sem direção' })).toBeTruthy();
      expect(screen.queryByRole('table')).toBeNull();
    } finally {
      window.matchMedia = original;
    }
  });

  it('mostra o aviso informativo sem rolar e nunca chama o score de probabilidade', async () => {
    stubApi({
      '/v1/meta': () => ({ body: syntheticMeta(freshBeat()) }),
      '/v1/radar': () => ({ body: syntheticRadar() }),
    });
    renderAt('/');
    expect(await screen.findByLabelText('Aviso informativo')).toBeTruthy();
    await screen.findByText('AAAUSDT');
    const page = document.body.textContent ?? '';
    expect(page).not.toMatch(/\d+%\s*de (alta|chance)|probabilidade de (alta|lucro) (é|de) \d/i);
    expect(page).not.toMatch(/sinal de (compra|venda)/i);
  });

  it('filtra por direção e troca de estratégia pela aba', async () => {
    const calls = stubApi({
      '/v1/meta': () => ({ body: syntheticMeta(freshBeat()) }),
      '/v1/radar': () => ({ body: syntheticRadar() }),
    });
    renderAt('/');
    await screen.findByText('AAAUSDT');
    fireEvent.click(screen.getByRole('button', { name: 'Baixa' }));
    await waitFor(() => expect(screen.queryByText('AAAUSDT')).toBeNull());
    expect(screen.getByText('BBBUSDT')).toBeTruthy();
    expect(screen.queryByText('CCCUSDT')).toBeNull();

    // Radix Tabs troca de aba no mousedown.
    const day = screen.getByRole('tab', { name: 'Day' });
    fireEvent.mouseDown(day, { button: 0 });
    await waitFor(() => expect(calls).toContain('/v1/radar?strategy=DAY_TRADE'));
  });

  it('ações tokenizadas ficam numa seção separada, com aviso próprio', async () => {
    const calls = stubApi({
      '/v1/meta': () => ({ body: syntheticMeta(freshBeat()) }),
      '/v1/radar': () => ({
        body: {
          ...syntheticRadar(),
          assetClass: 'TOKENIZED_STOCK',
          assetDisclaimer: TOKENIZED_STOCK_DISCLAIMER,
          items: [],
        },
      }),
    });
    renderAt('/?secao=acoes');
    expect(await screen.findByText('Nenhuma ação tokenizada selecionada ainda.')).toBeTruthy();
    expect(calls).toContain('/v1/radar?strategy=SWING_TRADE&assetClass=TOKENIZED_STOCK');
    expect(screen.getByText(TOKENIZED_STOCK_DISCLAIMER)).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Ações tokenizadas' }).getAttribute('aria-selected'),
    ).toBe('true');

    // Volta para cripto: pede o radar sem o parâmetro (o padrão da API).
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Criptomoedas' }), { button: 0 });
    await waitFor(() => expect(calls).toContain('/v1/radar?strategy=SWING_TRADE'));
    expect(screen.queryByText(TOKENIZED_STOCK_DISCLAIMER)).toBeNull();
  });

  it('favoritos: estrela, filtro e favoritos que saíram da seleção (proposta 0010)', async () => {
    // Favorito antigo SINTÉTICO que não está mais no radar.
    window.localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        version: 1,
        favorites: [{ symbol: 'ZZZUSDT', assetClass: 'CRYPTO' }],
        defaultStrategy: null,
        defaultAssetClass: null,
      }),
    );
    stubApi({
      '/v1/meta': () => ({ body: syntheticMeta(freshBeat()) }),
      '/v1/radar': () => ({ body: syntheticRadar() }),
    });
    renderAt('/');
    await screen.findByText('AAAUSDT');
    fireEvent.click(screen.getByRole('button', { name: 'Marcar AAA como favorito' }));
    expect(
      screen.getByRole('button', { name: 'Tirar AAA dos favoritos' }).getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Favoritos' }));
    await waitFor(() => expect(screen.queryByText('BBBUSDT')).toBeNull());
    expect(screen.getByText('AAAUSDT')).toBeTruthy();
    const outside = screen.getByRole('region', { name: 'Favoritos fora da seleção atual' });
    expect(within(outside).getByRole('link', { name: 'ZZZUSDT' }).getAttribute('href')).toBe(
      '/ativo/ZZZUSDT',
    );
    expect(JSON.parse(window.localStorage.getItem(PREFERENCES_KEY)!)).toMatchObject({
      favorites: [
        { symbol: 'ZZZUSDT', assetClass: 'CRYPTO' },
        { symbol: 'AAAUSDT', assetClass: 'CRYPTO' },
      ],
    });
  });

  it('abre na estratégia e na seção preferidas, mas o endereço manda', async () => {
    window.localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({
        version: 1,
        favorites: [],
        defaultStrategy: 'DAY_TRADE',
        defaultAssetClass: 'TOKENIZED_STOCK',
      }),
    );
    const calls = stubApi({
      '/v1/meta': () => ({ body: syntheticMeta(freshBeat()) }),
      '/v1/radar': () => ({ body: syntheticRadar() }),
    });
    renderAt('/');
    await waitFor(() =>
      expect(calls).toContain('/v1/radar?strategy=DAY_TRADE&assetClass=TOKENIZED_STOCK'),
    );
    // Trocar para Criptomoedas funciona mesmo com a preferência em ações.
    await screen.findByText('AAAUSDT');
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Criptomoedas' }), { button: 0 });
    await waitFor(() => expect(calls).toContain('/v1/radar?strategy=DAY_TRADE'));
  });

  it('mostra a faixa de dados desatualizados quando o worker parou', async () => {
    stubApi({
      '/v1/meta': () => ({ body: syntheticMeta('2020-01-01T00:00:00.000Z') }),
      '/v1/radar': () => ({ body: syntheticRadar() }),
    });
    renderAt('/');
    expect(await screen.findByText(/podem estar desatualizados/)).toBeTruthy();
  });

  it('erro da API aparece como alerta', async () => {
    stubApi({
      '/v1/meta': () => ({ body: syntheticMeta(freshBeat()) }),
      '/v1/radar': () => ({ status: 500, body: {} }),
    });
    renderAt('/');
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível');
  });
});
