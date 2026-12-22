import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { pollWhileWatching } from './pollWhileWatching';

const hide = (hidden: boolean) => {
  Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
};
beforeEach(() => { vi.useFakeTimers(); hide(false); });
afterEach(() => { vi.useRealTimers(); hide(false); });

it('asks again only after the last answer, and stops when the page is left', async () => {
  let answer!: () => void;
  const ask = vi.fn(() => new Promise<void>((r) => { answer = r; }));
  const stop = pollWhileWatching(ask, 2000);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(ask).toHaveBeenCalledTimes(1);
  answer();
  await vi.advanceTimersByTimeAsync(2000);
  expect(ask).toHaveBeenCalledTimes(2);
  stop();
  answer();
  await vi.advanceTimersByTimeAsync(20_000);
  expect(ask).toHaveBeenCalledTimes(2);
});

it('slows down in the background, asks at once on return, and survives a failed answer', async () => {
  const ask = vi.fn(async () => { throw new Error('offline'); });
  const stop = pollWhileWatching(ask, 2000);
  await vi.advanceTimersByTimeAsync(2000);
  hide(true);
  await vi.advanceTimersByTimeAsync(2000);
  const before = ask.mock.calls.length;
  await vi.advanceTimersByTimeAsync(10_000);
  expect(ask.mock.calls.length).toBe(before);
  hide(false);
  await vi.advanceTimersByTimeAsync(0);
  expect(ask.mock.calls.length).toBe(before + 1);
  stop();
});
