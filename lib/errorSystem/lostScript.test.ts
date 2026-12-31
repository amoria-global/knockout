import { describe, expect, it, vi } from 'vitest';
import { quietPageTurns } from '../pageTurn';
import { isLostScript, mayReload } from './lostScript';

describe('a script that did not arrive', () => {
  it('is known in every browser', () => {
    expect([Object.assign(new Error('x'), { name: 'ChunkLoadError' }), new Error('Failed to load chunk /_next/static/chunks/a.js from module 1'), new Error('error loading dynamically imported module: /a.js'), new Error('Failed to fetch dynamically imported module')].every(isLostScript)).toBe(true);
    expect([new Error("Cannot read properties of undefined (reading 'id')"), new Error('Failed to fetch'), null, undefined, 'x'].some(isLostScript)).toBe(false);
  });
  it('loads the page again once a minute, and never without a memory', () => {
    const m = new Map<string, string>(), store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect([mayReload(store, 1_000_000), mayReload(store, 1_030_000), mayReload(store, 1_061_000)]).toEqual([true, false, true]);
    expect(mayReload(undefined, 1)).toBe(false); expect(mayReload({ getItem: () => { throw new Error('closed'); }, setItem: () => {} }, 1_000_000)).toBe(false);
  });
});
it('keeps quiet when a page turn is given up', async () => {
  const target = new EventTarget(), heard = vi.fn(); process.on('unhandledRejection', heard); quietPageTurns(target);
  const no = () => Promise.reject(new DOMException('Skipping view transition because skipTransition() was called.', 'AbortError'));
  target.dispatchEvent(Object.assign(new Event('pagereveal'), { viewTransition: { ready: no(), finished: Promise.resolve(), updateCallbackDone: Promise.resolve() } })); target.dispatchEvent(new Event('pageswap'));
  await new Promise((r) => setTimeout(r, 20)); expect(heard).not.toHaveBeenCalled(); process.off('unhandledRejection', heard);
});
