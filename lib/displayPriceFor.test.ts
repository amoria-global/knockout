import { describe, it, expect } from 'vitest';
import { displayPriceFor } from './geoPricing';

describe('displayPriceFor (EVT-04)', () => {
  const paidEvent = { streamFee: 5000, price: 0 };
  const freeEvent = { streamFee: 0, price: 0 };

  it('a region set to free is free, not the default fee', () => {
    expect(displayPriceFor(paidEvent, { price: 0 })).toEqual({ price: 0, paid: false, fromGeo: true });
  });
  it('a region with a price on a default-free event is paid', () => {
    expect(displayPriceFor(freeEvent, { price: 3000 })).toEqual({ price: 3000, paid: true, fromGeo: true });
  });
  it('falls back to the default only when the lookup did not answer', () => {
    expect(displayPriceFor(paidEvent, null)).toEqual({ price: 5000, paid: true, fromGeo: false });
    expect(displayPriceFor(paidEvent, { price: null })).toMatchObject({ paid: true, fromGeo: false });
    expect(displayPriceFor(freeEvent, undefined)).toEqual({ price: 0, paid: false, fromGeo: false });
  });
  it('a blocked place does not use the resolved price', () => {
    expect(displayPriceFor(paidEvent, { price: 0, block: { unknown: false, message: 'x' } })).toMatchObject({ fromGeo: false, paid: true });
  });
});
