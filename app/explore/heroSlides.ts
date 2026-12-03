import type { ExploreItem } from "./exploreApi";

export const HERO_SLIDE_MS = 4000;
export const HERO_MAX_SLIDES = 6;

/**
 * The pictures the Explore hero cycles through: landscape photos first, one per creator
 * where possible so the strip shows variety, topped up with the rest, at most HERO_MAX_SLIDES.
 * Clips are skipped (a still is needed) and so is anything without a preview.
 */
export function pickHeroSlides(items: ExploreItem[], max = HERO_MAX_SLIDES): ExploreItem[] {
  const photos = items.filter(i => i.previewUrl && i.mediaType === "PHOTO");
  const wide = photos.filter(i => (i.aspectRatio || 1) >= 1.2);
  const pool = wide.length >= 2 ? wide : photos;
  const out: ExploreItem[] = [];
  const seen = new Set<string>();
  for (const i of pool) {
    const who = String(i.creator?.id ?? i.creator?.name ?? i.id);
    if (seen.has(who)) continue;
    seen.add(who);
    out.push(i);
    if (out.length >= max) return out;
  }
  for (const i of pool) {
    if (out.length >= max) break;
    if (!out.includes(i)) out.push(i);
  }
  if (out.length === 0) {
    const any = items.find(i => i.previewUrl);
    if (any) out.push(any);
  }
  return out;
}

/** Same three positions as the photographer cards: on screen, just left, queued on the right. */
export function slidePosition(i: number, current: number, total: number): "active" | "left" | "right" {
  if (i === current) return "active";
  return (i + 1) % total === current ? "left" : "right";
}
