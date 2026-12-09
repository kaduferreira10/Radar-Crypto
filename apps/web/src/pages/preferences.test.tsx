import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PREFERENCES_KEY } from '../lib/preferences.ts';
import { stubApi, syntheticMeta } from '../testing/fixtures.ts';
import { renderAt } from '../testing/render.tsx';

// Dados SINTÉTICOS.
const stored = () => JSON.parse(window.localStorage.getItem(PREFERENCES_KEY) ?? 'null') as unknown;

describe('Preferências (proposta 0010)', () => {
  it('escolhe como o radar abre e explica que fica só no navegador', async () => {
    stubApi({ '/v1/meta': () => ({ body: syntheticMeta(new Date().toISOString()) }) });
    renderAt('/preferencias');
    expect(await screen.findByText(/Guardadas só neste navegador/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Position' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ações tokenizadas' }));
    expect(stored()).toMatchObject({
      defaultStrategy: 'POSITION_TRADE',
      defaultAssetClass: 'TOKENIZED_STOCK',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Padrão (Swing)' }));
    expect(stored()).toMatchObject({ defaultStrategy: null });
  });

  it('importa um arquivo de favoritos e exporta de volta', async () => {
    stubApi({ '/v1/meta': () => ({ body: syntheticMeta(new Date().toISOString()) }) });
    renderAt('/preferencias');
    await screen.findByText('Nenhum favorito.', { exact: false });
    const file = new File(
      [
        JSON.stringify({
          // Arquivo no formato anterior ao rebranding: continua aceito.
          app: 'CryptoRadar',
          kind: 'favoritos',
          version: 1,
          exportedAt: '2026-12-08T00:00:00.000Z',
          favorites: [{ symbol: 'SSSBUSDT', assetClass: 'TOKENIZED_STOCK' }],
        }),
      ],
      'favoritos.json',
      { type: 'application/json' },
    );
    fireEvent.change(screen.getByLabelText('Arquivo de favoritos'), { target: { files: [file] } });
    expect(await screen.findByText(/1 favorito\(s\) adicionado\(s\); total 1/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'SSSBUSDT' })).toBeTruthy();

    const createObjectURL = vi.fn(() => 'blob:teste');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Exportar favoritos' }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(createObjectURL).toHaveBeenCalled();
  });

  it('arquivo inválido mostra o motivo', async () => {
    stubApi({ '/v1/meta': () => ({ body: syntheticMeta(new Date().toISOString()) }) });
    renderAt('/preferencias');
    await screen.findByText(/Guardadas só neste navegador/);
    const file = new File(['{"outro":true}'], 'x.json', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText('Arquivo de favoritos'), { target: { files: [file] } });
    expect(await screen.findByText(/não é uma cópia de favoritos/)).toBeTruthy();
  });
});
