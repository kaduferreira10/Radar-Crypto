import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Context, MiddlewareHandler } from 'hono';
import { serveStatic } from '@hono/node-server/serve-static';

/**
 * Caminhos da própria API. O site nunca responde neles: assim um erro da API
 * continua sendo JSON, e não a página inicial. `/admin` (sem barra) é a página
 * do painel no site; as rotas da API do painel ficam em `/admin/...`.
 */
export function isApiPath(path: string): boolean {
  return (
    path === '/health' ||
    path === '/v1' ||
    path.startsWith('/v1/') ||
    path === '/auth' ||
    path.startsWith('/auth/') ||
    path.startsWith('/admin/')
  );
}

export interface WebAssets {
  /** Arquivos estáticos (JS, CSS, imagens) do build do site. */
  serveFiles: MiddlewareHandler;
  /** Responde com o index.html (rotas do React, como /ativo/BTCUSDT). */
  serveIndex: (c: Context) => Response;
}

/**
 * Entrega o site montado por `vite build` (proposta 0006: API e site no mesmo
 * endereço). Retorna undefined se a pasta não tiver index.html.
 */
export function createWebAssets(distDir: string): WebAssets | undefined {
  const indexPath = join(distDir, 'index.html');
  if (!existsSync(indexPath)) return undefined;
  const indexHtml = readFileSync(indexPath, 'utf8');

  const files = serveStatic({ root: distDir });

  const serveIndex = (c: Context) => {
    c.header('Cache-Control', 'no-cache');
    return c.html(indexHtml);
  };

  return {
    serveFiles: async (c, next) => {
      if ((c.req.method !== 'GET' && c.req.method !== 'HEAD') || isApiPath(c.req.path)) {
        return next();
      }
      if (c.req.path === '/' || c.req.path === '/index.html') return serveIndex(c);
      const res = await files(c, next);
      if (res instanceof Response && res.ok) {
        // Arquivos de /assets têm hash no nome: podem ficar em cache por um ano.
        // O resto (ícones etc.) é revalidado a cada visita.
        res.headers.set(
          'Cache-Control',
          c.req.path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        );
      }
      return res;
    },
    serveIndex,
  };
}

/** A página pede HTML (navegação do navegador), e não um arquivo ou JSON. */
export function wantsHtml(c: Context): boolean {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') return false;
  if (isApiPath(c.req.path)) return false;
  // Arquivo inexistente com extensão (ex.: /assets/velho.js) continua 404.
  if (/\.[a-z0-9]{1,8}$/i.test(c.req.path)) return false;
  return true;
}
