'use client';
import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';

const query = '(prefers-reduced-motion: reduce)';
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(query);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
/** True for people who asked their device for less motion. */
export const useCalm = () => useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);

/** Whether the element is on screen now. With {@code once} it stays true after the first time. */
export function useSeen(ref: RefObject<Element | null>, { margin = '0px', threshold = 0, once = false } = {}): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => {
      setSeen(e.isIntersecting);
      if (e.isIntersecting && once) io.disconnect();
    }, { rootMargin: margin, threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin, threshold, once]);
  return seen;
}
