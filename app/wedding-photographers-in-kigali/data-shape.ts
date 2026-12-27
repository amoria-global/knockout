/** What the page is given, and the price steps. Kept apart from data.ts, which belongs to the server. */
export interface Person { id: string; name: string; photo: string; price: number | null; currency: string; href: string }
export interface Kigali { /** Everybody in the directory, also those whose pictures are only a logo. */ total: number; people: Person[]; low: number; middle: number }

/** Upper ends of the price steps, in RWF. The last step has no end. */
export const STEPS = [50_000, 100_000, 200_000, 500_000, 1_000_000];
export function stepOf(p: Pick<Person, 'price' | 'currency'>): number {
  if (p.price == null || p.currency !== 'RWF') return -1;
  const i = STEPS.findIndex((s) => p.price! <= s);
  return i < 0 ? STEPS.length : i;
}

/** The lowest price, and the one that half of them do not go over. */
export function figures(prices: number[]): { low: number; middle: number } {
  const p = [...prices].sort((a, b) => a - b);
  return { low: p[0] ?? 0, middle: p[Math.ceil(p.length / 2) - 1] ?? 0 };
}
