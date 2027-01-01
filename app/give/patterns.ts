/**
 * What is woven into the basket, one pattern for each purpose. A pattern says which thread a stitch gets: {@code r} is the round it is in,
 * counted from the foot of the wall, {@code a} how far around it is, 0 to 1. Thread 0 is the plain sisal.
 */
export interface Pattern { threads: string[]; at: (r: number, a: number) => number }
const saw = (x: number) => Math.abs((x % 1) - .5) * 2;
export const PATTERNS: Pattern[] = [
  // Family: two lines that go up and down together.
  { threads: ['#e9d8b2', '#d6166f', '#14306e'], at: (r, a) => { const d = (r - saw(a * 9) * 6 + 24) % 10; return d < 2 ? 1 : d >= 3 && d < 4.4 ? 2 : 0; } },
  // Education: steps that climb.
  { threads: ['#e9d8b2', '#0f8b94', '#5a22a8', '#f0b419'], at: (r, a) => { const s = Math.floor(a * 10 * 5) / 5 % 1, k = (r + 20) % 11, up = Math.floor(s * 5) * 2; return k < 1 ? 3 : k <= up + .5 && k > 1 ? (Math.floor(a * 10) % 2 ? 1 : 2) : 0; } },
  // Food: fields in rows, with the sun on them.
  { threads: ['#e9d8b2', '#2f8f3e', '#f0a41c', '#a8401f'], at: (r, a) => { const k = (r + 21) % 9; if (k < 2) return 3; if (k >= 5 && k < 6) return 2; const w = Math.floor(a * 36 + (k > 5 ? .5 : 0)) % 2; return (k >= 3 && k < 5) || k >= 6 && k < 8 ? (w ? 1 : 0) : 0; } },
  // Disability: diamonds that hold one another.
  { threads: ['#e9d8b2', '#c8342b', '#1c4fa8', '#14181f'], at: (r, a) => { const u = saw(a * 8), v = Math.abs(((r + 23) % 14) - 7) / 7, d = u + v; return Math.abs(d - 1) < .13 ? 3 : d < .5 ? 1 : d > 1.55 ? 2 : 0; } },
];
