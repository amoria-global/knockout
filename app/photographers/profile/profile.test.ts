import { describe, expect, it } from 'vitest';
import { cardName } from './around';
import { PROFILE } from './copy';
import { wallOf } from './wall';

describe('a photographer\'s page', () => {
  it('has a wall without a hole for any number of photos', () => {
    for (let n = 1; n <= 23; n++) { const w = wallOf(n); expect(w).toHaveLength(n); expect(w.reduce((a, [c, r]) => a + c * r, 0) % 8, `${n}`).toBe(0); }
  });
  it('finds the small picture the backend made of an original', () => {
    // java.util.UUID.nameUUIDFromBytes("/photographer/a.jpg")
    expect(cardName('https://backend.connekyt.com/uploads/photographer/a.jpg')).toMatch(/^card-[0-9a-f]{8}-[0-9a-f]{4}-3[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/);
    expect(cardName('https://elsewhere.test/a.jpg')).toBeNull();
  });
  it('says everything in three languages, never with a long dash, and never calls anybody verified', () => {
    for (const c of Object.values(PROFILE)) { expect(Object.keys(c).sort()).toEqual(Object.keys(PROFILE.en).sort()); expect(Object.values(c).map(String).join(' ')).not.toMatch(/[–—]|verified|vérifié|verificado/i); }
  });
});
