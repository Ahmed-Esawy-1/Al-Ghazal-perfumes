import React, { memo, useEffect, useRef, useState } from 'react';
import { PerfumeCardSkeleton } from './PerfumeCard';

interface DeferredSectionProps {
  children: React.ReactNode;
  minHeight?: number;
  scrollThresholdPx?: number;
  rootMargin?: string;
  forceLoad?: boolean;
  anchorId?: string;
}

export const DeferredSection = memo(function DeferredSection({
  children,
  minHeight = 280,
  scrollThresholdPx = 100,
  rootMargin = '180px 0px',
  forceLoad = false,
  anchorId,
}: DeferredSectionProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [scrollUnlocked, setScrollUnlocked] = useState<boolean>(() => {
    if (forceLoad) return true;
    if (typeof window === 'undefined') return false;
    return window.scrollY >= scrollThresholdPx || Boolean(window.location.hash);
  });
  const [isVisible, setIsVisible] = useState<boolean>(() => forceLoad);

  useEffect(() => {
    if (forceLoad) {
      setScrollUnlocked(true);
      setIsVisible(true);
      return;
    }

    if (scrollUnlocked) return;

    const handleScroll = () => {
      if (window.scrollY >= scrollThresholdPx) {
        setScrollUnlocked(true);
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [forceLoad, scrollThresholdPx, scrollUnlocked]);

  useEffect(() => {
    if (isVisible || !scrollUnlocked) return;

    const target = hostRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [isVisible, rootMargin, scrollUnlocked]);

  if (isVisible) {
    return <>{children}</>;
  }

  return (
    <div
      id={anchorId}
      ref={hostRef}
      style={{ minHeight }}
      aria-busy="true"
      className="w-full border-b border-border bg-canvas flex items-center justify-center px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-7xl w-full mx-auto py-12 space-y-6">
        <div className="space-y-2 animate-pulse">
          <div className="h-3.5 w-28 bg-surface-alt rounded" />
          <div className="h-7 w-56 bg-surface-alt rounded" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          <PerfumeCardSkeleton />
          <PerfumeCardSkeleton />
          <PerfumeCardSkeleton className="hidden sm:flex" />
          <PerfumeCardSkeleton className="hidden lg:flex" />
        </div>
      </div>
    </div>
  );
});
