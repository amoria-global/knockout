'use client';
import { useLayoutEffect, useEffect, useSyncExternalStore } from 'react';

/**
 * Light and dark. The choice is kept in a cookie for .connekyt.com, like the language, so that the dashboard, which lives at another address,
 * opens in the same colours; the copy in this browser's own storage stays for choices made before the cookie existed. It is written on <html data-ck-theme>, where dark.css reads it. Dark is the default.
 * Pages that were drawn for both call useThemedPage. On the others the bar sets the attribute (usePlainPage) and the page itself stays as it is.
 */
export type Theme = 'light' | 'dark';
const KEY = 'ck-theme', EVENT = 'ck-theme', COOKIE = 'ck_theme';
/** Runs before the first paint, so nobody sees a white flash. */
export const THEME_SCRIPT = `(function(){var t,m=document.cookie.match(/(?:^|; )${COOKIE}=(light|dark)/);if(m)t=m[1];else try{t=localStorage.getItem('${KEY}')}catch(e){}if(t!=='light')document.documentElement.setAttribute('data-ck-theme','dark')})()`;

/** The same on a page without a dark version of its own: only what is ours turns dark there (bar, footer, windows), see base.css. */
export const PLAIN_SCRIPT = `document.documentElement.setAttribute('data-ck-plain','');${THEME_SCRIPT}`;

const inCookie = () => document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=(light|dark)`))?.[1] as Theme | undefined;
const saved = (): Theme => { try { return (inCookie() ?? localStorage.getItem(KEY)) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } };
/** The other address reads it too. Secure, and for the whole of connekyt.com; on a computer of ours it stays on localhost. */
function carry(t: Theme) {
  const end = `=${t}; path=/; max-age=31536000; SameSite=Lax`;
  document.cookie = location.hostname.endsWith('connekyt.com') ? `${COOKIE}${end}; domain=.connekyt.com; Secure` : `${COOKIE}${end}`;
}
export const themeNow = (): Theme => (document.documentElement.getAttribute('data-ck-theme') === 'dark' ? 'dark' : 'light');

function apply(t: Theme) {
  const html = document.documentElement;
  if (t === 'dark') html.setAttribute('data-ck-theme', 'dark'); else html.removeAttribute('data-ck-theme');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0b111d' : '#083A85');
  window.dispatchEvent(new Event(EVENT));
}

/** Keeps the choice and turns the page over, opening from the switch like an iris where the browser can. */
export function setTheme(t: Theme, from?: { x: number; y: number }) {
  carry(t);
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
/** Called by the bar on every other page, so that the bar never changes from one page to the next. */
export function usePlainPage(plain: boolean) {
  useBeforePaint(() => {
    if (!plain) return;
    const html = document.documentElement, other = (e: StorageEvent) => { if (e.key === KEY) apply(saved()); };
    html.setAttribute('data-ck-plain', '');
    apply(saved());
    window.addEventListener('storage', other);
    return () => { window.removeEventListener('storage', other); html.removeAttribute('data-ck-plain'); apply('light'); };
  }, [plain]);
}

/** Called by a page that has a dark version: applies the saved choice, follows other tabs, and leaves other pages light. */
export function useThemedPage() {
  useBeforePaint(() => {
    apply(saved());
    // A choice from before the cookie goes over with them the next time they open their dashboard.
    if (!inCookie()) try { const old = localStorage.getItem(KEY); if (old === 'light' || old === 'dark') carry(old); } catch { /* nothing to carry */ }
    const other = (e: StorageEvent) => { if (e.key === KEY) apply(saved()); };
    window.addEventListener('storage', other);
    return () => { window.removeEventListener('storage', other); apply('light'); };
  }, []);
}
