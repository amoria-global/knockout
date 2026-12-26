import { describe, expect, it } from 'vitest';
import { rwf, TOWN } from './copy';
import { figures, STEPS, stepOf } from './data-shape';
import { weddingFirst, weddingRank, WEDDINGS } from './weddings';

describe('the Kigali wedding page', () => {
  it('says "half start at this or less" only when that is so', () => {
    for (const prices of [[20, 50, 100], [20, 50, 100, 400], [7], [5, 5, 5, 900]]) {
      const { low, middle } = figures(prices);
      expect(low).toBe(Math.min(...prices));
      expect(prices.filter((p) => p <= middle).length * 2).toBeGreaterThanOrEqual(prices.length);
    }
    expect(figures([])).toEqual({ low: 0, middle: 0 });
  });

  it('puts everybody at one price step, and nobody whose price is in other money', () => {
    expect([50_000, 50_001, 1_000_000, 1_000_001].map((price) => stepOf({ price, currency: 'RWF' }))).toEqual([0, 1, 4, 5]);
    expect(stepOf({ price: 1000, currency: 'USD' })).toBe(-1);
    expect(stepOf({ price: null, currency: 'RWF' })).toBe(-1);
  });

  it('opens with a wedding, not with whatever picture comes first', () => {
    const wedding = `https://x/${WEDDINGS[2]}`;
    expect(weddingFirst(['https://x/football.jpg', wedding])[0]).toBe(wedding);
    expect(weddingRank(['https://x/football.jpg', wedding])).toBe(2);
    expect(weddingRank(['https://x/football.jpg'])).toBe(WEDDINGS.length);
  });

  it('is complete in three languages, names the same steps, and still makes sense without figures', () => {
    for (const l of ['en', 'fr', 'es'] as const) {
      const c = TOWN[l];
      expect(c.steps, l).toHaveLength(STEPS.length + 1);
      expect(c.parts).toHaveLength(4);
      expect(c.questions(78, rwf(20000), rwf(100000))).toHaveLength(TOWN.en.questions(0, '', '').length);
      const said = JSON.stringify([c, c.line(1, 'a', 'b'), c.questions(0, '', ''), c.questions(9, 'a', 'b')]);
      expect(said).not.toMatch(/[–—]|undefined|NaN/);
      expect(c.questions(0, '', '').some((x) => /(^|\D)0\D/.test(x.a))).toBe(false);
    }
  });
});
