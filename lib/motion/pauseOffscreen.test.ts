import fs from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { pauseOffscreen } from './pauseOffscreen';

afterEach(() => vi.unstubAllGlobals());

it('holds sections still while they are out of view, and lets go when the page is left', () => {
  let tell!: (e: { target: Element; isIntersecting: boolean }[]) => void;
  const disconnect = vi.fn();
  vi.stubGlobal('IntersectionObserver', class { constructor(cb: typeof tell) { tell = cb; } observe() {} disconnect = disconnect; });
  document.body.innerHTML = '<main><section id="a"></section><section id="b"></section></main>';
  const [a, b] = [document.getElementById('a')!, document.getElementById('b')!];
  const stop = pauseOffscreen(document);
  tell([{ target: a, isIntersecting: true }, { target: b, isIntersecting: false }]);
  expect([a, b].map((x) => x.hasAttribute('data-offscreen'))).toEqual([false, true]);
  tell([{ target: b, isIntersecting: true }]);
  expect(b.hasAttribute('data-offscreen')).toBe(false);
  tell([{ target: a, isIntersecting: false }]);
  stop();
  expect(a.hasAttribute('data-offscreen')).toBe(false);
  expect(disconnect).toHaveBeenCalled();
});

it('the home page paints its glows as gradients, not as large blurs', () => {
  const home = fs.readFileSync('app/HomeClient.tsx', 'utf8');
  const blurs = [...home.matchAll(/(?<!backdrop-)(?<!ackdropF)(?:filter|ilter): '?blur\((\d+)px\)/g)].map((m) => +m[1]).filter((n) => n > 14);
  expect(blurs).toEqual([]);
});
