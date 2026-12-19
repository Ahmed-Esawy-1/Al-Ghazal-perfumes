import { RefObject, useCallback, useEffect, useState } from 'react';

export interface HorizontalScrollState {
  canPrev: boolean;
  canNext: boolean;
  updateScrollState: () => void;
}

const EDGE_TOLERANCE_PX = 2;

/**
 * Tracks whether an RTL horizontal scroll container has room to scroll
 * toward previous (right / start) or next (left / end).
 */
export function useHorizontalScrollState(
  ref: RefObject<HTMLDivElement | null>,
  itemCount: number,
  hasMore = false
): HorizontalScrollState {
  const [state, setState] = useState<{ canPrev: boolean; canNext: boolean }>({
    canPrev: false,
    canNext: false,
  });

  const updateScrollState = useCallback(() => {
    const el = ref.current;
    if (!el) {
      setState((prev) =>
        !prev.canPrev && !prev.canNext ? prev : { canPrev: false, canNext: false }
      );
      return;
    }

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= EDGE_TOLERANCE_PX) {
      setState((prev) =>
        !prev.canPrev && !prev.canNext ? prev : { canPrev: false, canNext: false }
      );
      return;
    }

    const scrollLeft = el.scrollLeft;
    // In RTL containers, modern Chrome/Firefox/Safari use negative scrollLeft:
    // 0 at the right (start), -maxScroll at the left (end).
    let distanceFromStart: number;
    if (scrollLeft <= 0) {
      distanceFromStart = Math.abs(scrollLeft);
    } else {
      // Fallback for legacy positive RTL or LTR behavior
      const isRtl =
        typeof window !== 'undefined' && window.getComputedStyle(el).direction === 'rtl';
      distanceFromStart = isRtl ? Math.max(0, maxScroll - scrollLeft) : scrollLeft;
    }

    const canPrev = distanceFromStart > EDGE_TOLERANCE_PX;
    const canNext = distanceFromStart < maxScroll - EDGE_TOLERANCE_PX || hasMore;

    setState((prev) =>
      prev.canPrev === canPrev && prev.canNext === canNext ? prev : { canPrev, canNext }
    );
  }, [ref, hasMore]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    updateScrollState();
    const rafId = window.requestAnimationFrame(updateScrollState);

    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      observer?.disconnect();
    };
  }, [ref, itemCount, updateScrollState]);

  return {
    canPrev: state.canPrev,
    canNext: state.canNext,
    updateScrollState,
  };
}
