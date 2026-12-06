import { fetchStorefrontBundleViaRest } from '../src/shared/cloudflareCore';

interface EdgeCacheStorageLike {
  default: {
    match(request: Request): Promise<Response | undefined>;
    put(request: Request, response: Response): Promise<void>;
  };
}

interface StorefrontSeoPayload {
  perfumes?: Array<{
    name?: string;
    description?: string;
    category?: string;
    price?: number;
    inStock?: boolean;
  }>;
  faqs?: Array<{
    question?: string;
    answer?: string;
    isActive?: boolean;
  }>;
  settings?: {
    brandName?: string;
    heroImageUrl?: string;
    logoUrl?: string;
    phoneDisplay?: string;
    email?: string;
    address?: string;
    seoTitle?: string;
    seoDescription?: string;
    seoKeywords?: string;
    googleVerificationCode?: string;
  } | null;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function serializeSafeJsonLd(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function replaceMetaContent(html: string, pattern: RegExp, newTag: string): string {
  return pattern.test(html) ? html.replace(pattern, newTag) : html;
}

async function loadCachedSeoBundle(
  requestUrl: string,
  waitUntil: (promise: Promise<unknown>) => void
): Promise<StorefrontSeoPayload | null> {
  const cfCaches = (globalThis as unknown as { caches?: EdgeCacheStorageLike }).caches;
  const cacheUrl = new URL('/api/storefront', requestUrl);
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });

  try {
    if (cfCaches?.default) {
      const hit = await cfCaches.default.match(cacheKey);
      if (hit) {
        return (await hit.json()) as StorefrontSeoPayload;
      }
    }

    const bundle = await fetchStorefrontBundleViaRest();
    if (cfCaches?.default) {
      const cacheRes = Response.json(bundle, {
        headers: {
          'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600',
        },
      });
      waitUntil(cfCaches.default.put(cacheKey, cacheRes));
    }
    return bundle as StorefrontSeoPayload;
  } catch {
    return null;
  }
}

export const onRequest = async (context: {
  request: Request;
  next: () => Promise<Response>;
  waitUntil: (promise: Promise<unknown>) => void;
}): Promise<Response> => {
  const { request } = context;
  if (request.method !== 'GET') {
    return context.next();
  }

  const url = new URL(request.url);
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/assets/') ||
    url.pathname === '/sitemap.xml' ||
    url.pathname === '/robots.txt' ||
    /\.[a-zA-Z0-9]{2,6}$/.test(url.pathname)
  ) {
    return context.next();
  }

  const accept = request.headers.get('accept') || '';
  if (!accept.includes('text/html') && !accept.includes('*/*')) {
    return context.next();
  }

  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  let html = await response.text();
  const origin = url.origin;
  const canonicalUrl = `${origin}${url.pathname === '/' ? '/' : url.pathname}`;
  const isPrivateRoute =
    url.pathname.startsWith('/dashboard') ||
    url.pathname.startsWith('/auth') ||
    url.pathname.startsWith('/login');

  html = html.replaceAll('__BASE_URL__', origin);

  const headers = new Headers(response.headers);
  if (isPrivateRoute) {
    html = replaceMetaContent(
      html,
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      '<meta name="robots" content="noindex, nofollow" />'
    );
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(html, { status: response.status, headers });
  }

  const bundle = await loadCachedSeoBundle(request.url, context.waitUntil);
  const settings = bundle?.settings;
  if (settings) {
    const brandName = settings.brandName || 'El Ghazal';
    const seoTitle = settings.seoTitle || `${brandName} – متجر العطور الأصلية في مصر`;
    const seoDescription =
      settings.seoDescription ||
      'تسوق أشهر العطور الأصلية في السوق المصري مع شحن لجميع المحافظات وطلب مباشر عبر واتساب.';
    const seoKeywords = settings.seoKeywords || '';
    const rawShareImg =
      settings.heroImageUrl?.trim() || settings.logoUrl?.trim() || '/elghazal-logo.webp';
    const heroImageUrl = rawShareImg.startsWith('http')
      ? rawShareImg
      : `${origin}${rawShareImg.startsWith('/') ? rawShareImg : `/${rawShareImg}`}`;

    html = replaceMetaContent(
      html,
      /<title>[\s\S]*?<\/title>/i,
      `<title>${escapeHtmlText(seoTitle)}</title>`
    );
    html = replaceMetaContent(
      html,
      /<meta\s+name="description"[\s\S]*?\/?>/i,
      `<meta name="description" content="${escapeHtmlAttr(seoDescription)}" />`
    );
    if (seoKeywords) {
      html = replaceMetaContent(
        html,
        /<meta\s+name="keywords"[\s\S]*?\/?>/i,
        `<meta name="keywords" content="${escapeHtmlAttr(seoKeywords)}" />`
      );
    }

    html = replaceMetaContent(
      html,
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`
    );
    html = replaceMetaContent(
      html,
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`
    );
    html = replaceMetaContent(
      html,
      /<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:site_name" content="${escapeHtmlAttr(brandName)}" />`
    );
    html = replaceMetaContent(
      html,
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${escapeHtmlAttr(seoTitle)}" />`
    );
    html = replaceMetaContent(
      html,
      /<meta\s+property="og:description"[\s\S]*?\/?>/i,
      `<meta property="og:description" content="${escapeHtmlAttr(seoDescription)}" />`
    );
    html = replaceMetaContent(
      html,
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${escapeHtmlAttr(seoTitle)}" />`
    );
    html = replaceMetaContent(
      html,
      /<meta\s+name="twitter:description"[\s\S]*?\/?>/i,
      `<meta name="twitter:description" content="${escapeHtmlAttr(seoDescription)}" />`
    );

    if (heroImageUrl.startsWith('http')) {
      html = replaceMetaContent(
        html,
        /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:image" content="${escapeHtmlAttr(heroImageUrl)}" />`
      );
      html = replaceMetaContent(
        html,
        /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="twitter:image" content="${escapeHtmlAttr(heroImageUrl)}" />`
      );
    }

    const cleanVerification = (settings.googleVerificationCode || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 120);
    if (cleanVerification) {
      html = html.replace(
        '</head>',
        `    <meta name="google-site-verification" content="${escapeHtmlAttr(cleanVerification)}" />\n  </head>`
      );
    }

    const perfumes = (bundle?.perfumes || []).slice(0, 12);
    const activeFaqs = (bundle?.faqs || []).filter((f) => f.isActive !== false).slice(0, 10);
    const graph: Record<string, unknown>[] = [
      {
        '@type': 'Store',
        name: brandName,
        description: seoDescription,
        url: origin,
        ...(heroImageUrl.startsWith('http') ? { image: heroImageUrl } : {}),
        ...(settings.phoneDisplay ? { telephone: settings.phoneDisplay } : {}),
        ...(settings.email ? { email: settings.email } : {}),
        address: {
          '@type': 'PostalAddress',
          streetAddress: settings.address || 'القاهرة، مصر',
          addressLocality: 'القاهرة',
          addressCountry: 'EG',
        },
        ...(perfumes.length > 0
          ? {
              hasOfferCatalog: {
                '@type': 'OfferCatalog',
                name: `تشكيلة عطور ${brandName}`,
                itemListElement: perfumes.map((p, index) => ({
                  '@type': 'ListItem',
                  position: index + 1,
                  item: {
                    '@type': 'Product',
                    name: p.name || '',
                    description: p.description || '',
                    category: p.category || '',
                    brand: { '@type': 'Brand', name: brandName },
                    offers: {
                      '@type': 'Offer',
                      priceCurrency: 'EGP',
                      price: String(p.price || 0),
                      availability:
                        p.inStock !== false
                          ? 'https://schema.org/InStock'
                          : 'https://schema.org/OutOfStock',
                    },
                  },
                })),
              },
            }
          : {}),
      },
    ];

    if (activeFaqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: activeFaqs.map((f) => ({
          '@type': 'Question',
          name: f.question || '',
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer || '',
          },
        })),
      });
    }

    html = replaceMetaContent(
      html,
      /<script\s+id="elghazal-jsonld"\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script id="elghazal-jsonld" type="application/ld+json">${serializeSafeJsonLd({
        '@context': 'https://schema.org',
        '@graph': graph,
      })}</script>`
    );
  }

  headers.set('Content-Type', 'text/html; charset=utf-8');
  return new Response(html, {
    status: response.status,
    headers,
  });
};
