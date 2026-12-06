import { Sparkles } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

const loadedImageUrls = new Set<string>();

function rememberLoadedUrl(url: string) {
  if (loadedImageUrls.size > 300) {
    const first = loadedImageUrls.values().next().value;
    if (first) loadedImageUrls.delete(first);
  }
  loadedImageUrls.add(url);
}

/**
 * Downscales known image CDNs (Cloudinary) to match card/hero display widths
 * and prefers WebP compression, reducing payload bytes without altering DB URLs.
 */
export function optimizeImageUrl(rawUrl: string, targetWidth?: number): string {
  const trimmed = rawUrl.trim();
  if (!trimmed || !targetWidth || !/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();

    if (host === 'res.cloudinary.com' && url.pathname.includes('/image/upload/')) {
      const [prefix, rest] = url.pathname.split('/image/upload/');
      if (rest && !/^(f_|q_|w_|c_)/.test(rest)) {
        const quality = targetWidth <= 520 ? 'q_auto:good' : 'q_auto';
        url.pathname = `${prefix}/image/upload/f_auto,${quality},w_${targetWidth},c_limit/${rest}`;
        return url.toString();
      }
    }
  } catch {
    return trimmed;
  }

  return trimmed;
}

export function preloadImageUrl(rawUrl: string, targetWidth?: number): void {
  if (typeof window === 'undefined' || !rawUrl) return;
  const resolved = optimizeImageUrl(rawUrl, targetWidth);
  if (!resolved || loadedImageUrls.has(resolved)) return;

  const img = new window.Image();
  img.referrerPolicy = 'no-referrer';
  img.decoding = 'async';
  img.onload = () => rememberLoadedUrl(resolved);
  img.src = resolved;
}

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
  priority?: boolean;
  deferUntilVisible?: boolean;
  targetWidth?: number;
}

export const ResilientImage = memo(function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel = 'El Ghazal',
  loading = 'lazy',
  priority = false,
  deferUntilVisible = true,
  targetWidth,
}: ResilientImageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const resolvedSrc = useMemo(
    () => optimizeImageUrl(src, targetWidth),
    [src, targetWidth]
  );

  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState<boolean>(() =>
    Boolean(resolvedSrc && loadedImageUrls.has(resolvedSrc))
  );
  const [shouldLoad, setShouldLoad] = useState<boolean>(
    () =>
      priority ||
      loading === 'eager' ||
      !deferUntilVisible ||
      Boolean(resolvedSrc && loadedImageUrls.has(resolvedSrc))
  );

  useEffect(() => {
    setFailed(false);
    const alreadyCached = Boolean(resolvedSrc && loadedImageUrls.has(resolvedSrc));
    setLoaded(alreadyCached);
    if (alreadyCached) {
      setShouldLoad(true);
    }
  }, [resolvedSrc]);

  useEffect(() => {
    if (shouldLoad || priority || loading === 'eager') {
      setShouldLoad(true);
      return;
    }

    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px 0px', threshold: 0.01 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [loading, priority, shouldLoad]);

  // Immediately reveal cached images if the browser finished decoding synchronously
  useEffect(() => {
    const imgEl = imgRef.current;
    if (shouldLoad && imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      if (resolvedSrc) rememberLoadedUrl(resolvedSrc);
      setLoaded(true);
    }
  }, [resolvedSrc, shouldLoad]);

  const handleLoad = useCallback(() => {
    if (resolvedSrc) rememberLoadedUrl(resolvedSrc);
    setLoaded(true);
  }, [resolvedSrc]);

  const handleError = useCallback(() => {
    setFailed(true);
  }, []);

  if (!resolvedSrc || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-surface-alt text-ink-muted p-6 text-center select-none ${className}`}
      >
        <Sparkles className="w-7 h-7 text-accent mb-2 opacity-80" aria-hidden="true" />
        <span className="font-brand text-base tracking-wide text-ink">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden flex items-center justify-center">
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-surface-alt"
        />
      )}
      {shouldLoad && (
        <img
          ref={imgRef}
          src={resolvedSrc}
          alt={alt}
          loading={priority ? 'eager' : loading}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onLoad={handleLoad}
          onError={handleError}
          className={`${className} transition-opacity duration-150 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
});
