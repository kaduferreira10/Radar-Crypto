import { BRAND, BRAND_META_DESCRIPTION } from '@cryptoradar/core';
import { screen } from '@testing-library/react';
import type { HtmlTagDescriptor, IndexHtmlTransformResult, ResolvedConfig } from 'vite';
import { describe, expect, it } from 'vitest';
import { brandManifest, brandPlugin } from '../brand-plugin.ts';
import { stubApi, syntheticMeta } from './testing/fixtures.ts';
import { renderAt } from './testing/render.tsx';

function transform(base: string) {
  const plugin = brandPlugin();
  (plugin.configResolved as (c: ResolvedConfig) => void)({ base } as ResolvedConfig);
  const hook = plugin.transformIndexHtml as {
    handler: (html: string) => IndexHtmlTransformResult;
  };
  return hook.handler('<title>%BRAND_NAME%</title>') as { html: string; tags: HtmlTagDescriptor[] };
}

describe('Marca (CryptoK)', () => {
  it('uma única fonte de identidade', () => {
    expect(BRAND.name).toBe('CryptoK');
    expect(BRAND.description).toBe('Plataforma de inteligência e análise de criptoativos.');
    expect(BRAND_META_DESCRIPTION).toMatch(/^CryptoK: plataforma de inteligência/);
    expect(BRAND_META_DESCRIPTION).toContain('não é recomendação de investimento');
    expect(BRAND_META_DESCRIPTION).not.toMatch(/oportunidade|sinal de compra|probabilidade/i);
  });

  it('injeta título, SEO, compartilhamento, ícones e manifest no index.html', () => {
    const { html, tags } = transform('./');
    expect(html).toBe('<title>CryptoK</title>');
    const attr = (key: string) =>
      tags.find((t) => t.attrs?.name === key || t.attrs?.property === key || t.attrs?.rel === key)
        ?.attrs;
    expect(attr('description')?.content).toBe(BRAND_META_DESCRIPTION);
    expect(attr('og:title')?.content).toBe('CryptoK');
    expect(attr('og:site_name')?.content).toBe('CryptoK');
    expect(attr('twitter:card')?.content).toBe('summary');
    // Demonstração servida de uma subpasta: caminhos relativos.
    expect(attr('icon')?.href).toBe('./favicon.svg');
    expect(attr('manifest')?.href).toBe('./manifest.webmanifest');
    // Sem domínio próprio: nada de URL absoluta inventada.
    expect(tags.some((t) => /og:url|og:image/.test(String(t.attrs?.property)))).toBe(false);
    expect(transform('/').tags.find((t) => t.attrs?.rel === 'icon')?.attrs?.href).toBe(
      '/favicon.svg',
    );
  });

  it('manifest com o nome e a cor da marca', () => {
    expect(brandManifest()).toMatchObject({
      name: 'CryptoK',
      short_name: 'CryptoK',
      description: BRAND.description,
      lang: 'pt-BR',
      display: 'standalone',
    });
  });

  it('logotipo e rodapé mostram o novo nome', async () => {
    stubApi({ '/v1/meta': () => ({ body: syntheticMeta(new Date().toISOString()) }) });
    renderAt('/metodologia');
    expect(await screen.findByRole('link', { name: 'CryptoK: início' })).toBeTruthy();
    expect(screen.getByText(BRAND.description, { exact: false })).toBeTruthy();
    expect(document.body.textContent).not.toContain('CryptoRadar');
  });
});
