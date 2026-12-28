import FACES from './faces.json';

/** [across, down, height of the face, width, height, how light it is] for a face; [width, height, ground] for a logo; [width, height] for anything else. */
type Seen = (number | string)[];
const seen = (url?: string | null): Seen | undefined => (url ? (FACES as Record<string, Seen>)[url.slice(url.lastIndexOf('/') + 1)] : undefined);
export interface Face { x: number; y: number; h: number; w: number; r: number; tall: number; light: number }

export function faceOf(url?: string | null): Face | null {
  const s = seen(url);
  return s?.length === 6 ? { x: +s[0], y: +s[1], h: +s[2], w: +s[3], tall: +s[4], r: +s[3] / +s[4], light: +s[5] } : null;
}
/** The picture no larger than it is shown: photographers upload files of several megabytes, and a preview is as large as a thumbnail. */
export const sized = (url: string, w: 128 | 256 | 640 | 828 | 1200 | 1920) => (/^https:\/\/backend\.connekyt\.com\/.+\.(jpe?g|png|webp)$/i.test(url) ? `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75` : url);
/** The colour a logo stands on, or null when the picture is a photograph. */
export const groundOf = (url?: string | null): string | null => { const s = seen(url); return s?.length === 3 ? String(s[2]) : null; };

/** Sharp enough to stand large, not in the dark, and a person in a portrait, not a mouth that fills the picture. */
export const standsWell = (f: Face | null): f is Face => !!f && f.h * f.tall > 105 && f.h < 0.6 && f.light > 72;

/**
 * How large the picture is and where it lies, in percent of a box of the given shape (width over height), so that every head is about
 * equally large and at the same height. It always fills the box and is never blown up beyond what it can bear.
 */
export function cutTo(f: Face, shape: number, head = 0.25, at = 0.32): { width: string; height: string; left: string; top: string } {
  const fill = Math.max(1, shape / f.r), high = Math.min(Math.max(fill, head / f.h), Math.max(fill, 2.1)), wide = (high * f.r) / shape;
  const pc = (n: number) => `${(n * 100).toFixed(2)}%`;
  return { width: pc(wide), height: pc(high), left: pc(Math.min(0, Math.max(1 - wide, 0.5 - f.x * wide))), top: pc(Math.min(0, Math.max(1 - high, at - f.y * high))) };
}
