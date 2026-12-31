/**
 * A page whose script did not arrive: the line broke, or the site was renewed while the page was open. Loading it again is all it takes, so
 * that is done for the person, once. A second time within a minute it is a real fault and the error page is shown and reported.
 */
const KEY = 'ck-lost-script', AGAIN = 60_000;

export function isLostScript(error: unknown): boolean {
  const e = error as { name?: unknown; message?: unknown } | null | undefined;
  return e?.name === 'ChunkLoadError' || /Failed to load chunk|Loading chunk \S+ failed|(?:error loading|failed to fetch) dynamically imported module/i.test(String(e?.message ?? ''));
}

/** Whether the page may be loaded again now. Without a memory it may not, or it could go on for ever. */
export function mayReload(store: Pick<Storage, 'getItem' | 'setItem'> | undefined, now: number): boolean {
  try {
    if (!store || now - Number(store.getItem(KEY) ?? 0) < AGAIN) return false;
    store.setItem(KEY, String(now));
    return true;
  } catch { return false; }
}
