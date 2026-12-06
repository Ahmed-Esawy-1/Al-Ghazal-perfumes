import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  fetchStorefrontBundleViaRest,
  isCloudinaryConfigured,
  sanitizeUploadFolder,
  uploadImageToCloudinary,
  validateImagePayload,
  verifyStoreManager,
} from './src/shared/cloudflareCore';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const STOREFRONT_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedStorefrontBundle: { expiresAt: number; data: unknown } | null = null;

function getCloudinaryEnvConfig() {
  return {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  };
}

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

  // Storage & Edge Cache API routes (registered before Vite SPA fallback)
  app.get('/api/storage-status', (_req, res) => {
    const cloudinaryConfigured = isCloudinaryConfigured(getCloudinaryEnvConfig());
    res.set('Cache-Control', 'no-store').json({
      configured: cloudinaryConfigured,
      provider: cloudinaryConfigured ? 'cloudinary' : 'inline',
      cloudinaryConfigured,
      edgeCacheEnabled: true,
    });
  });

  app.post(
    '/api/upload-image',
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '2mb' }),
    async (req, res) => {
      const authResult = await verifyStoreManager(req.headers.authorization);
      if (!authResult.ok) {
        res.status(authResult.status).json({ error: authResult.message });
        return;
      }

      if (!Buffer.isBuffer(req.body)) {
        res.status(400).json({ error: 'بيانات الصورة غير صالحة.' });
        return;
      }

      const bytes = new Uint8Array(req.body);
      const imageCheck = validateImagePayload(bytes);
      if (!imageCheck.ok) {
        res.status(400).json({ error: imageCheck.message });
        return;
      }

      const folder = sanitizeUploadFolder(
        typeof req.query.folder === 'string' ? req.query.folder : null
      );
      const fileName = typeof req.query.filename === 'string' ? req.query.filename : null;

      const cloudRes = await uploadImageToCloudinary({
        bytes,
        contentType: imageCheck.contentType,
        ext: imageCheck.ext,
        folder,
        fileName,
        config: getCloudinaryEnvConfig(),
      });

      if (!cloudRes.ok) {
        res.status(cloudRes.status).json({ error: cloudRes.message });
        return;
      }

      res.json({
        url: cloudRes.url,
        key: cloudRes.key,
        storage: 'cloudinary',
      });
    }
  );

  app.get('/api/storefront', async (_req, res) => {
    const now = Date.now();
    if (cachedStorefrontBundle && cachedStorefrontBundle.expiresAt > now) {
      res
        .set('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600')
        .json(cachedStorefrontBundle.data);
      return;
    }

    try {
      const bundle = await fetchStorefrontBundleViaRest();
      cachedStorefrontBundle = {
        expiresAt: now + STOREFRONT_CACHE_TTL_MS,
        data: bundle,
      };
      res
        .set('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600')
        .json(bundle);
    } catch {
      res
        .status(503)
        .set('Cache-Control', 'no-store')
        .json({ error: 'تعذر تحميل بيانات المتجر مؤقتاً.' });
    }
  });

  app.post('/api/cache-purge', async (req, res) => {
    const authResult = await verifyStoreManager(req.headers.authorization);
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.message });
      return;
    }
    cachedStorefrontBundle = null;
    res.set('Cache-Control', 'no-store').json({ ok: true, purged: true });
  });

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
        'Disallow: /api/',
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
    // HMR is disabled in this environment; Vite's built-in /@vite/client still opens a WebSocket
    // to port 24678 in middlewareMode, which fails behind HTTPS reverse proxies. Provide a clean
    // style & no-op HMR shim so CSS loading and dev modules run with zero WebSocket errors.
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
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
  }

  // SPA fallback with SSR-injected SEO metadata
  app.get('*', async (req, res, next) => {
    try {
      const url = req.originalUrl;
      const baseUrl = getBaseUrl(req);

      let template: string;
      if (!isProduction && vite) {
        template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
      } else {
        template = fs.readFileSync(path.resolve(__dirname, 'dist', 'index.html'), 'utf-8');
      }

      const html = template.replaceAll('__BASE_URL__', baseUrl);
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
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
