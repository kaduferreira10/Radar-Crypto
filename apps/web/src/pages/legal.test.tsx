import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { stubApi, syntheticMeta } from '../testing/fixtures.ts';
import { renderAt } from '../testing/render.tsx';

describe('Termos e privacidade', () => {
  it('os termos dizem que o conteúdo é informativo e não é recomendação', async () => {
    stubApi({ '/v1/meta': () => ({ body: syntheticMeta(new Date().toISOString()) }) });
    renderAt('/termos');
    expect(await screen.findByRole('heading', { name: 'Termos de uso', level: 1 })).toBeTruthy();
    expect(screen.getByText('2. Conteúdo informativo, não recomendação')).toBeTruthy();
    expect(screen.getByText(/art\. 49 do Código de Defesa do Consumidor/)).toBeTruthy();
  });

  it('a política descreve dados, cookies, pixels com consentimento e direitos da LGPD', async () => {
    stubApi({ '/v1/meta': () => ({ body: syntheticMeta(new Date().toISOString()) }) });
    renderAt('/privacidade');
    expect(
      await screen.findByRole('heading', { name: 'Política de privacidade', level: 1 }),
    ).toBeTruthy();
    expect(screen.getByText('3. Cookies, pixels e tecnologias parecidas')).toBeTruthy();
    expect(screen.getByText('depois do seu consentimento')).toBeTruthy();
    expect(screen.getByText('8. Seus direitos')).toBeTruthy();
  });

  it('o rodapé leva aos dois documentos', async () => {
    stubApi({ '/v1/meta': () => ({ body: syntheticMeta(new Date().toISOString()) }) });
    renderAt('/metodologia');
    const footer = await screen.findByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Termos de uso' }).getAttribute('href')).toBe(
      '/termos',
    );
    expect(
      within(footer).getByRole('link', { name: 'Política de privacidade' }).getAttribute('href'),
    ).toBe('/privacidade');
  });
});
