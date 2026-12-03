import { describe, expect, it } from 'vitest';
import { REQUEST_TIMEOUT_MS, timeoutForPath } from './proxy-timeouts';

describe('timeoutForPath', () => {
  it('gives the AI price-list reader two minutes', () => {
    expect(timeoutForPath('photographer/packages/ai-extract')).toBe(120_000);
  });
  it('keeps every other call at the normal limit', () => {
    expect(timeoutForPath('photographer/packages')).toBe(REQUEST_TIMEOUT_MS);
    expect(timeoutForPath('photographer/packages/ai-extract/x')).toBe(REQUEST_TIMEOUT_MS);
    expect(timeoutForPath('auth/login')).toBe(REQUEST_TIMEOUT_MS);
  });
});
