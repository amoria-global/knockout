import { describe, expect, it } from 'vitest';
import { isUnknownStartOutcome } from './startOutcome';

/**
 * After a payment start that did not come back clean, "we do not know" and "it was refused" must stay apart. Only the
 * second may put a Pay button back in front of the buyer.
 */
describe('isUnknownStartOutcome', () => {
  it('treats the backend ambiguous answer as unknown, under either key', () => {
    expect(isUnknownStartOutcome({ success: false, statusCode: 202, data: { code: 'AMBIGUOUS' } })).toBe(true);
    expect(isUnknownStartOutcome({ success: false, data: { errorCode: 'AMBIGUOUS' } })).toBe(true);
    expect(isUnknownStartOutcome({ success: false, data: { code: 'IN_PROGRESS' } })).toBe(true);
  });

  it('treats a proxy or gateway timeout as unknown', () => {
    for (const statusCode of [408, 502, 504]) {
      expect(isUnknownStartOutcome({ success: false, statusCode, error: 'x' })).toBe(true);
    }
    expect(isUnknownStartOutcome({ success: false, error: 'The server took too long to answer. Please try again.' })).toBe(true);
    expect(isUnknownStartOutcome({ success: false, error: 'Request timed out after 30000ms. Please try again.' })).toBe(true);
    expect(isUnknownStartOutcome({ success: false, error: 'Unable to connect to server. Please check your internet connection.' })).toBe(true);
  });

  it('treats a thrown network error as unknown', () => {
    expect(isUnknownStartOutcome(undefined, new TypeError('Failed to fetch'))).toBe(true);
    expect(isUnknownStartOutcome(undefined, new Error('boom'))).toBe(false);
  });

  it('keeps a definite refusal retryable', () => {
    expect(isUnknownStartOutcome({ success: false, statusCode: 400, error: 'Phone number is not valid for MTN.' })).toBe(false);
    expect(isUnknownStartOutcome({ success: false, statusCode: 503, error: 'Prices are not available for your region right now.' })).toBe(false);
    expect(isUnknownStartOutcome({ success: true, data: { refid: 'R1' } })).toBe(false);
    expect(isUnknownStartOutcome(null)).toBe(false);
  });
});
