import { verifyStoreManager } from '../../src/shared/cloudflareCore';

interface EdgeCacheStorageLike {
  default: {
    delete(request: Request): Promise<boolean>;
  };
}

export const onRequestPost = async (context: { request: Request }): Promise<Response> => {
  const authResult = await verifyStoreManager(context.request.headers.get('authorization'));
  if (!authResult.ok) {
    return Response.json({ error: authResult.message }, { status: authResult.status });
  }

  const cacheUrl = new URL('/api/storefront', context.request.url);
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
  const cfCaches = (globalThis as unknown as { caches?: EdgeCacheStorageLike }).caches;

  let purged = false;
  if (cfCaches?.default) {
    purged = await cfCaches.default.delete(cacheKey);
  }

  return Response.json(
    { ok: true, purged },
    { headers: { 'Cache-Control': 'no-store' } }
  );
};
