import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

function getBaseUrl(req: express.Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0] || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0] || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  // SEO: Dynamic robots.txt and sitemap.xml (registered before Vite/static middlewares)
  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /dashboard',
        'Disallow: /auth',
        'Disallow: /login',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = getBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
    <image:image>
      <image:loc>${baseUrl}/elghazal-logo.webp</image:loc>
    </image:image>
  </url>
</urlset>`;
    res.type('application/xml').send(xml);
  });

  let vite: import('vite').ViteDevServer | undefined;

  if (!isProduction) {
    // HMR is disabled in this environment; provide a lightweight no-op client shim
    // so CSS loading and dev modules run with zero WebSocket errors.
    app.get('/@vite/client', (_req, res) => {
      res
        .type('application/javascript; charset=utf-8')
        .set('Cache-Control', 'no-store')
        .send(
          [
            'const sheetsMap = new Map();',
            'export function updateStyle(id, content) {',
            '  let style = sheetsMap.get(id);',
            '  if (!style) {',
            '    style = document.createElement("style");',
            '    style.setAttribute("type", "text/css");',
            '    style.setAttribute("data-vite-dev-id", id);',
            '    style.textContent = content;',
            '    document.head.appendChild(style);',
            '    sheetsMap.set(id, style);',
            '  } else if (style.textContent !== content) {',
            '    style.textContent = content;',
            '  }',
            '}',
            'export function removeStyle(id) {',
            '  const style = sheetsMap.get(id);',
            '  if (style) {',
            '    style.remove();',
            '    sheetsMap.delete(id);',
            '  }',
            '}',
            'export function createHotContext() {',
            '  return {',
            '    data: {},',
            '    accept() {},',
            '    acceptExports() {},',
            '    dispose() {},',
            '    prune() {},',
            '    invalidate() {},',
            '    on() {},',
            '    off() {},',
            '    send() {},',
            '  };',
            '}',
            'export function injectQuery(url) { return url; }',
            'export class ErrorOverlay extends HTMLElement {}',
          ].join('\n')
        );
    });

    const { createServer: createViteServer } = await import('vite');
    vite = await createViteServer({
      root: ROOT_DIR,
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distPath, { index: false }));
  }

  // SPA fallback
  app.get('*', async (req, res, next) => {
    try {
      const url = req.originalUrl;

      let template: string;
      if (!isProduction && vite) {
        template = fs.readFileSync(path.resolve(ROOT_DIR, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
      } else {
        template = fs.readFileSync(path.resolve(ROOT_DIR, 'dist', 'index.html'), 'utf-8');
      }

      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(template);
    } catch (error) {
      if (!isProduction && vite && error instanceof Error) {
        vite.ssrFixStacktrace(error);
      }
      next(error);
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`El Ghazal server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
