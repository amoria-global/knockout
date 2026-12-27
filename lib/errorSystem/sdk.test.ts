import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Sdk } from './sdk';

const fake = () => ({ captureException: vi.fn() }) as unknown as Sdk & { captureException: ReturnType<typeof vi.fn> };
let mod: typeof import('./sdk');
beforeEach(async () => { vi.resetModules(); mod = await import('./sdk'); });
afterEach(() => vi.useRealTimers());

describe('the error SDK that comes later', () => {
  it('keeps an error from before it arrived, and brings it at once', async () => {
    const sdk = fake(), init = vi.fn();
    mod.startSdk(init, async () => sdk);
    expect(mod.sdkExpected()).toBe(true);
    expect(mod.sdkNow()).toBeNull();
    const boom = new Error('early');
    window.dispatchEvent(new ErrorEvent('error', { error: boom }));
    await vi.waitFor(() => expect(sdk.captureException).toHaveBeenCalledWith(boom));
    expect(init).toHaveBeenCalledTimes(1);
    // From here on the SDK listens itself, so nothing may be told twice.
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('later') }));
    await Promise.resolve();
    expect(sdk.captureException).toHaveBeenCalledTimes(1);
  });
  it('comes by itself once the page is at rest', async () => {
    vi.useFakeTimers();
    const get = vi.fn(async () => fake());
    mod.startSdk(() => {}, get);
    expect(get).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(9000);
    expect(get).toHaveBeenCalledTimes(1);
  });
  it('hands over to the plain sender when it cannot be fetched', async () => {
    const plain = vi.fn();
    mod.startSdk(() => {}, async () => { throw new Error('blocked'); });
    mod.whenSdkFails(plain);
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('x') }));
    await vi.waitFor(() => expect(plain).toHaveBeenCalledTimes(1));
    expect(mod.sdkExpected()).toBe(false);
  });
});
