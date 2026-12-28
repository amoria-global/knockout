'use client';
import { useEffect, type RefObject } from 'react';
import { NEXT } from './Card';

/** Between two cards. */
const BEAT = 850;

/**
 * Gives the cards on the screen their turn, one after the other, so that something always moves and never everything at once. The one that
 * has waited longest is next. Cards out of sight rest, and all of them rest when somebody asked for calm.
 */
export function useLively(list: RefObject<HTMLElement | null>, on: boolean, cards: number) {
  useEffect(() => {
    const el = list.current;
    if (!el || !on || !cards) return;
    const seen = new Set<Element>(), last = new WeakMap<Element, number>();
    const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))), { threshold: 0.6 });
    el.querySelectorAll('.pc').forEach((c) => io.observe(c));
    let count = 0;
    const beat = setInterval(() => {
      if (document.hidden || !seen.size) return;
      const next = [...seen].sort((a, b) => (last.get(a) ?? -1) - (last.get(b) ?? -1))[0];
      last.set(next, count++);
      next.dispatchEvent(new Event(NEXT));
    }, BEAT);
    return () => { clearInterval(beat); io.disconnect(); };
  }, [list, on, cards]);
}
