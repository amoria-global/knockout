'use client';
import { useLayoutEffect, useEffect, useSyncExternalStore } from 'react';

/**
 * Light and dark. The choice is kept on this device and written on <html data-ck-theme>, where dark.css reads it. Dark is the default.
 * Only pages that were drawn for both call useThemedPage; everywhere else the attribute is absent and the page stays as it is.
 */
export type Theme = 'light' | 'dark';
const KEY = 'ck-theme', EVENT = 'ck-theme';
/** Runs before the first paint, so nobody sees a white flash. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem('${KEY}')}catch(e){}if(t!=='light')document.documentElement.setAttribute('data-ck-theme','dark')})()`;

const saved = (): Theme => { try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } };
export const themeNow = (): Theme => (document.documentElement.getAttribute('data-ck-theme') === 'dark' ? 'dark' : 'light');

function apply(t: Theme) {
  const html = document.documentElement;
  if (t === 'dark') html.setAttribute('data-ck-theme', 'dark'); else html.removeAttribute('data-ck-theme');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0b111d' : '#083A85');
  window.dispatchEvent(new Event(EVENT));
}

/** Keeps the choice and turns the page over, opening from the switch like an iris where the browser can. */
export function setTheme(t: Theme, from?: { x: number; y: number }) {
  try { localStorage.setItem(KEY, t); } catch { /* the page still turns, it is only forgotten later */ }
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } };
  if (!from || !doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(t); return; }
  const html = document.documentElement;
  html.classList.add('ck-turning');
  const turn = doc.startViewTransition(() => apply(t));
  const r = Math.hypot(Math.max(from.x, innerWidth - from.x), Math.max(from.y, innerHeight - from.y));
  turn.ready.then(() => html.animate({ clipPath: [`circle(0 at ${from.x}px ${from.y}px)`, `circle(${r}px at ${from.x}px ${from.y}px)`] }, { duration: 520, easing: 'cubic-bezier(.3, .7, .2, 1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  turn.finished.catch(() => {}).then(() => html.classList.remove('ck-turning'));
}

const subscribe = (cb: () => void) => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); };
export const useTheme = () => useSyncExternalStore(subscribe, themeNow, (): Theme => 'dark');

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;
/** Called by a page that has a dark version: applies the saved choice, follows other tabs, and leaves other pages light. */
export function useThemedPage() {
  useBeforePaint(() => {
    apply(saved());
    const other = (e: StorageEvent) => { if (e.key === KEY) apply(saved()); };
    window.addEventListener('storage', other);
    return () => { window.removeEventListener('storage', other); apply('light'); };
  }, []);
}
