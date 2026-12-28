import { describe, expect, it } from 'vitest';
import { afterPayment } from './afterPayment';

describe('what a booking says after a payment that did not finish', () => {
  it('only invites to pay again when the server has taken the unpaid booking back', () => {
    expect(afterPayment('revoked')).toMatch(/try again/i);
    expect(afterPayment('revoked', 'Amount too low. Please try again.')).toBe('Payment failed: Amount too low. Please try again.');
    for (const o of ['failed', 'prompt-live'] as const) for (const e of [undefined, 'We could not confirm that this payment started.']) {
      expect(afterPayment(o, e), o).not.toMatch(/payment failed|please try again/i);
      expect(afterPayment(o, e), o).toMatch(/email/);
    }
  });
});
