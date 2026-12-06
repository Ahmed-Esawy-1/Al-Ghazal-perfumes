import { fetchStorefrontBundleViaRest } from '../src/shared/cloudflareCore';

interface EdgeCacheStorageLike {
  default: {
    match(request: Request): Promise<Response | undefined>;
    put(request: Request, response: Response): Promise<void>;
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const onRequestGet = async (context: {
  request: Request;
  waitUntil: (promise: Promise<unknown>) => void;
}): Promise<Response> => {
  const origin = new URL(context.request.url).origin;
  const today = new Date().toISOString().split('T')[0];

  const imageEntries: Array<{ loc: string; title?: string }> = [];
  const seenImages = new Set<string>();

  const addImage = (rawUrl: string | undefined, title?: string) => {
    const trimmed = (rawUrl || '').trim();
    if (!trimmed || trimmed.startsWith('data:')) return;
    const absUrl = trimmed.startsWith('http')
      ? trimmed
      : `${origin}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
    if (seenImages.has(absUrl)) return;
    seenImages.add(absUrl);
    imageEntries.push({ loc: absUrl, title });
  };

  try {
    const cfCaches = (globalThis as unknown as { caches?: EdgeCacheStorageLike }).caches;
    const storefrontCacheKey = new Request(
      new URL('/api/storefront', context.request.url).toString(),
      { method: 'GET' }
    );
    const cachedStorefront = cfCaches?.default
      ? await cfCaches.default.match(storefrontCacheKey)
      : undefined;

    const bundle = cachedStorefront
      ? ((await cachedStorefront.json()) as {
          settings?: { brandName?: string; heroImageUrl?: string; logoUrl?: string } | null;
          perfumes?: Array<{ name?: string; imageUrl?: string }>;
        })
      : ((await fetchStorefrontBundleViaRest()) as {
          settings?: { brandName?: string; heroImageUrl?: string; logoUrl?: string } | null;
          perfumes?: Array<{ name?: string; imageUrl?: string }>;
        });

    const brandName = bundle.settings?.brandName || 'El Ghazal';
    addImage(bundle.settings?.heroImageUrl, brandName);
    addImage(bundle.settings?.logoUrl, brandName);
    (bundle.perfumes || []).slice(0, 30).forEach((p) => {
      addImage(p.imageUrl, p.name);
    });
  } catch {
    // Fallback smoothly to core URLs even if Firestore REST is temporarily unreachable
  }

  addImage('/elghazal-logo.webp', 'El Ghazal Perfumes');

  const imageBlocks = imageEntries
    .map((img) => {
      const titleTag = img.title
        ? `\n      <image:title>${escapeXml(img.title)}</image:title>`
        : '';
      return `    <image:image>\n      <image:loc>${escapeXml(img.loc)}</image:loc>${titleTag}\n    </image:image>`;
    })
    .join('\n');

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    '  <url>',
    `    <loc>${escapeXml(`${origin}/`)}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    '    <changefreq>daily</changefreq>',
    '    <priority>1.0</priority>',
    ...(imageBlocks ? [imageBlocks] : []),
    '  </url>',
    '</urlset>',
  ].join('\n');

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=3600',
    },
  });
};
