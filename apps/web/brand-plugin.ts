import type { Plugin, ResolvedConfig } from 'vite';
import { BRAND, BRAND_META_DESCRIPTION } from '../../packages/core/src/brand.ts';

const MANIFEST = 'manifest.webmanifest';

/** Manifest da aplicação (instalável na tela inicial). Caminhos relativos ao manifest. */
export function brandManifest() {
  return {
    name: BRAND.name,
    short_name: BRAND.shortName,
    description: BRAND.description,
    lang: 'pt-BR',
    start_url: '.',
    scope: '.',
    display: 'standalone',
    theme_color: BRAND.backgroundColor,
    background_color: BRAND.backgroundColor,
    icons: [
      { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}

/**
 * Injeta a identidade (BRAND) no index.html: título, descrição, Open Graph,
 * Twitter Card, cor do navegador, ícones e manifest. Sem URL nem imagem de
 * compartilhamento absolutas: a marca ainda não tem domínio próprio.
 */
export function brandPlugin(): Plugin {
  let config: ResolvedConfig;
  const href = (file: string) => `${config.base}${file}`;
  return {
    name: 'brand',
    configResolved(resolved) {
      config = resolved;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const meta = (attr: 'name' | 'property', key: string, content: string) => ({
          tag: 'meta',
          attrs: { [attr]: key, content },
          injectTo: 'head' as const,
        });
        const link = (rel: string, file: string, extra: Record<string, string> = {}) => ({
          tag: 'link',
          attrs: { rel, href: href(file), ...extra },
          injectTo: 'head' as const,
        });
        return {
          html: html.replaceAll('%BRAND_NAME%', BRAND.name),
          tags: [
            meta('name', 'description', BRAND_META_DESCRIPTION),
            meta('name', 'application-name', BRAND.name),
            meta('name', 'apple-mobile-web-app-title', BRAND.shortName),
            meta('name', 'theme-color', BRAND.backgroundColor),
            meta('property', 'og:type', 'website'),
            meta('property', 'og:site_name', BRAND.name),
            meta('property', 'og:title', BRAND.name),
            meta('property', 'og:description', BRAND_META_DESCRIPTION),
            meta('property', 'og:locale', 'pt_BR'),
            meta('name', 'twitter:card', 'summary'),
            meta('name', 'twitter:title', BRAND.name),
            meta('name', 'twitter:description', BRAND_META_DESCRIPTION),
            link('icon', 'favicon.svg', { type: 'image/svg+xml' }),
            link('apple-touch-icon', 'apple-touch-icon.png'),
            link('manifest', MANIFEST),
          ],
        };
      },
    },
    // Desenvolvimento: serve o manifest gerado.
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== href(MANIFEST)) return next();
        res.setHeader('content-type', 'application/manifest+json');
        res.end(JSON.stringify(brandManifest(), null, 2));
      });
    },
    // Build: grava o manifest junto dos arquivos estáticos.
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: MANIFEST,
        source: JSON.stringify(brandManifest(), null, 2),
      });
    },
  };
}
