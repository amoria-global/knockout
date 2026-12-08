import { describe, expect, it } from 'vitest';
import { showVerifyAccess } from './verifyAccess';

const base = { isPaid: true, hasPurchasedAccess: false, isCompleted: false, isCancelled: false };

describe('showVerifyAccess', () => {
  it('is offered on a paid event that has not ended', () => {
    expect(showVerifyAccess(base)).toBe(true);
  });

  it('is never offered on a free event', () => {
    expect(showVerifyAccess({ ...base, isPaid: false })).toBe(false);
  });

  it('is not offered once access is already held, or the event has ended or been cancelled', () => {
    expect(showVerifyAccess({ ...base, hasPurchasedAccess: true })).toBe(false);
    expect(showVerifyAccess({ ...base, isCompleted: true })).toBe(false);
    expect(showVerifyAccess({ ...base, isCancelled: true })).toBe(false);
  });
});
