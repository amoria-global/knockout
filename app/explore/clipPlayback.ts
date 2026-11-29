/**
 * Rules for moving thumbnails. Pure and shared so the card, the rail and the tests agree: clips only move when the
 * visitor has not asked for less motion or less data, and never more than MAX_PLAYING at the same time.
 */
export const MAX_PLAYING = 2;

type Nav = { connection?: { saveData?: boolean; effectiveType?: string } };

/** False for reduced motion, Save-Data and 2g/slow-2g links, so those visitors get the poster only and no video request. */
export function canAutoplay(win: Pick<Window, "matchMedia" | "navigator"> | undefined = typeof window === "undefined" ? undefined : window): boolean {
  if (!win) return false;
  if (win.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  const c = (win.navigator as unknown as Nav).connection;
  if (c?.saveData) return false;
  if (c?.effectiveType && /(^|-)2g$/.test(c.effectiveType)) return false;
  return true;
}

/** Hands out at most `max` play slots; a card asks when it comes into view and gives it back when it leaves. */
export function createSlots(max = MAX_PLAYING) {
  const held = new Set<string>();
  const listeners = new Set<() => void>();
  return {
    take(id: string): boolean {
      if (held.has(id)) return true;
      if (held.size >= max) return false;
      held.add(id);
      return true;
    },
    release(id: string) { if (held.delete(id)) listeners.forEach(l => l()); },
    count: () => held.size,
    /** Called whenever a slot frees up, so a waiting card can try again. Returns the unsubscribe. */
    onFree(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}

export const slots = createSlots();

/** "0:06 / 0:10" style label. */
export function clockPair(a: number, b: number): string {
  const f = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  return `${f(a)} / ${f(b)}`;
}

/** Share of the full length the preview covers, for the timeline (the rest is striped and locked). */
export function previewShare(previewSeconds: number, fullSeconds?: number | null): number {
  if (!fullSeconds || fullSeconds <= previewSeconds) return 1;
  return Math.max(0.05, previewSeconds / fullSeconds);
}
