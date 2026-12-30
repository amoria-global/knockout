/**
 * A piece of the site's code that did not arrive: a weak connection dropped one small file, and the page that needed it
 * cannot be drawn (Sentry CONNEKYT-LANDING-Z). The file is there, so loading the page once more almost always helps, and
 * drawing the page again does not, because the browser remembers the failed file.
 */
export function isLostPiece(error: unknown): boolean {
  const e = error as { name?: unknown; message?: unknown } | null | undefined;
  return e?.name === 'ChunkLoadError' || /failed to load chunk|loading (css )?chunk \S+ failed|dynamically imported module|importing a module script failed/i.test(typeof e?.message === 'string' ? e.message : '');
}

const KEY = 'ck-lost-piece', AGAIN_AFTER = 60_000;

/** Once a minute at most, never while offline, and never when the browser cannot remember that it was done: no endless loading. */
export function mayLoadAgain(now = Date.now()): boolean {
  if (typeof window === 'undefined' || navigator.onLine === false) return false;
  try { sessionStorage.setItem(KEY + '-try', '1'); return now - Number(sessionStorage.getItem(KEY) ?? 0) > AGAIN_AFTER; } catch { return false; }
}

export function loadAgain(now = Date.now()): void {
  try { sessionStorage.setItem(KEY, String(now)); } catch { /* mayLoadAgain has already said no */ }
  page.reload();
}

/** Apart, so that a test can watch it. */
export const page = { reload: () => window.location.reload() };
