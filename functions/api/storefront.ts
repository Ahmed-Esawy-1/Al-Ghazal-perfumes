import { fetchStorefrontBundleViaRest } from '../../src/shared/cloudflareCore';

interface EdgeCacheStorageLike {
  default: {
    match(request: Request): Promise<Response | undefined>;
    put(request: Request, response: Response): Promise<void>;
  };
}

export const onRequestGet = async (context: {
  request: Request;
  waitUntil: (promise: Promise<unknown>) => void;
}): Promise<Response> => {
  const cacheUrl = new URL('/api/storefront', context.request.url);
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
  const cfCaches = (globalThis as unknown as { caches?: EdgeCacheStorageLike }).caches;

  if (cfCaches?.default) {
    const cachedResponse = await cfCaches.default.match(cacheKey);
    if (cachedResponse) {
      return cachedResponse;
    }
  }

  try {
    const bundle = await fetchStorefrontBundleViaRest();
    const response = Response.json(bundle, {
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600',
      },
    });

    if (cfCaches?.default) {
      context.waitUntil(cfCaches.default.put(cacheKey, response.clone()));
    }

    return response;
  } catch {
    return Response.json(
      { error: 'تعذر تحميل بيانات المتجر مؤقتاً.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
};
