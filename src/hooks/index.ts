import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type React from 'react';

/** Observe when an element scrolls into view (fires once by default). */
export function useInView<T extends Element>(options: IntersectionObserverInit & { once?: boolean } = {}) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  const { once = true, threshold = 0.15, rootMargin = '0px 0px -40px 0px' } = options;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { threshold, rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [once, threshold, rootMargin]);
  return { ref, inView };
}

/** Animated number counter (easeOutCubic) started when `start` becomes true. */
export function useCountUp(target: number, start: boolean, duration = 1600) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!start) return;
    const reduce = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setValue(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, start, duration]);
  return value;
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} | OSAKA SPA` : 'OSAKA SPA – Hệ thống dưỡng sinh Nhật Bản';
    return () => {
      document.title = prev;
    };
  }, [title]);
}

/** Reactive media query. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', cb);
      return () => mql.removeEventListener('change', cb);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Items per view from a breakpoint map, e.g. { 0: 1, 640: 2, 1024: 3 }. */
export function useResponsiveCount(map: Record<number, number>): number {
  const sorted = useMemo(
    () =>
      Object.entries(map)
        .map(([k, v]) => [Number(k), v] as const)
        .sort((a, b) => a[0] - b[0]),
    [map],
  );
  const get = useCallback(() => {
    const w = typeof window === 'undefined' ? 1440 : window.innerWidth;
    let n = sorted[0]?.[1] ?? 1;
    for (const [bp, v] of sorted) if (w >= bp) n = v;
    return n;
  }, [sorted]);
  const [count, setCount] = useState(get);
  useEffect(() => {
    const onResize = () => setCount(get());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [get]);
  return count;
}

export interface CarouselOptions {
  count: number;
  perView?: number;
  loop?: boolean;
  autoplay?: number; // ms, 0 = off
}

/**
 * Carousel state machine. `index` is the first visible item.
 * maxIndex = count - perView; with loop the index wraps around, otherwise it clamps.
 */
export function useCarousel({ count, perView = 1, loop = true, autoplay = 0 }: CarouselOptions) {
  const maxIndex = Math.max(0, count - perView);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setIndex((i) => Math.min(i, maxIndex));
  }, [maxIndex]);

  const goTo = useCallback(
    (i: number) => {
      if (maxIndex === 0) return setIndex(0);
      if (loop) setIndex(((i % (maxIndex + 1)) + maxIndex + 1) % (maxIndex + 1));
      else setIndex(Math.max(0, Math.min(maxIndex, i)));
    },
    [maxIndex, loop],
  );
  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  useEffect(() => {
    if (!autoplay || paused || maxIndex === 0) return;
    if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setTimeout(next, autoplay);
    return () => window.clearTimeout(id);
  }, [autoplay, paused, next, maxIndex, index]);

  // Touch / pointer swipe
  const startX = useRef<number | null>(null);
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => {
      startX.current = e.clientX;
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (startX.current === null) return;
      const dx = e.clientX - startX.current;
      startX.current = null;
      if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
    },
    onPointerCancel: () => {
      startX.current = null;
    },
    onMouseEnter: () => setPaused(true),
    onMouseLeave: () => setPaused(false),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    },
  };

  return {
    index,
    maxIndex,
    goTo,
    next,
    prev,
    swipe,
    canPrev: loop ? maxIndex > 0 : index > 0,
    canNext: loop ? maxIndex > 0 : index < maxIndex,
  };
}

/** Lock body scroll while `locked` is true. */
export function useBodyLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    document.body.classList.add('no-scroll');
    return () => document.body.classList.remove('no-scroll');
  }, [locked]);
}

/** Subscribe to a localStorage-backed list that is updated through lib/storage.writeList. */
export function useStoredList<T>(key: string, read: () => T[]): T[] {
  const [list, setList] = useState<T[]>(read);
  useEffect(() => {
    const refresh = (e: Event) => {
      const k = (e as CustomEvent).detail ?? (e as StorageEvent).key;
      if (!k || k === key) setList(read());
    };
    window.addEventListener('osaka:storage', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('osaka:storage', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [key, read]);
  return list;
}
