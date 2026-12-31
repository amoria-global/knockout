/**
 * How good the line is, so that a film is only fetched when it can really run. Three answers:
 *   good    the full film
 *   slow    the small film, and only once enough of it is there to play without stopping
 *   saving  no film: the picture itself moves slowly (it costs nothing), as for people who asked their phone to save data
 * Chrome says what line it has. An iPhone does not, so there the pictures that already came tell how fast they came.
 */
export type Line = 'good' | 'slow' | 'saving';
type Net = { saveData?: boolean; effectiveType?: string; downlink?: number };
export const KB_SLOW = 180, KB_SAVING = 45;

/** Kilobytes a second, from the larger files of this page that came over the line. Null when too few did. */
export function measured(entries: { transferSize?: number; responseStart: number; responseEnd: number }[]): number | null {
  const big = entries.filter((e) => (e.transferSize ?? 0) > 24_000 && e.responseEnd > e.responseStart).map((e) => e.transferSize! / 1024 / ((e.responseEnd - e.responseStart) / 1000)).sort((a, b) => a - b);
  // Files share the line, so each alone looks slower than the line is; the better half is nearer to the truth.
  return big.length < 3 ? null : big[Math.floor(big.length * .7)];
}

let worse: Line | null = null;
/** A film stood still although it should have run: from now on this visit gets the lighter answer. */
export function stumbled() { worse = worse === 'slow' ? 'saving' : 'slow'; }
export const forgetLine = () => { worse = null; };

export function line(): Line {
  if (typeof navigator === 'undefined') return 'good';
  const n = (navigator as Navigator & { connection?: Net }).connection;
  if (n?.saveData || worse === 'saving' || /2g$/.test(n?.effectiveType ?? '')) return 'saving';
  if (worse === 'slow' || n?.effectiveType === '3g' || (n?.downlink !== undefined && n.downlink < 1.5)) return 'slow';
  if (!n && typeof performance !== 'undefined' && performance.getEntriesByType) { const kb = measured(performance.getEntriesByType('resource') as PerformanceResourceTiming[]); if (kb !== null) return kb < KB_SAVING ? 'saving' : kb < KB_SLOW ? 'slow' : 'good'; }
  return 'good';
}

/** The films that have a small twin beside them, `name-s.mp4`. The others are small already. */
const TWINS = new Set(['/landing/hero-wide', '/landing/hero-tall', '/wishes/camera', '/wishes/friends']);
export const filmFor = (src: string, l: Line): string | null => { if (l === 'saving') return null; const base = src.replace(/\.(mp4|webm)$/, ''); return l === 'slow' && TWINS.has(base) ? `${base}-s.mp4` : src; };

/** Calls back when a film that should run stands still for want of data. Returns the way to stop watching. */
export function onStall(v: HTMLVideoElement, act: () => void, patience = 2600): () => void {
  let t = 0;
  const wait = () => { if (!t && !v.paused) t = window.setTimeout(() => { t = 0; act(); }, patience); }, fine = () => { clearTimeout(t); t = 0; };
  const bad = ['waiting', 'stalled'], good = ['playing', 'pause', 'timeupdate', 'emptied', 'seeking'];
  bad.forEach((n) => v.addEventListener(n, wait)); good.forEach((n) => v.addEventListener(n, fine));
  return () => { fine(); bad.forEach((n) => v.removeEventListener(n, wait)); good.forEach((n) => v.removeEventListener(n, fine)); };
}
