import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import LazyVideo from './LazyVideo';
import DotGrid from './DotGrid';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Watch = { cb: (e: { isIntersecting: boolean }[]) => void };
let watches: Watch[] = [];
let host: HTMLDivElement;
let root: Root;
const play = vi.fn(async () => {});
const pause = vi.fn();

/** What the device is: a phone has no hover and a coarse pointer. */
function device({ mouse = false, calm = false } = {}) {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('reduced-motion') ? calm : mouse, addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}
const see = (on: boolean) => act(async () => { watches.forEach((w) => w.cb([{ isIntersecting: on }])); });

beforeEach(() => {
  watches = [];
  play.mockClear(); pause.mockClear();
  vi.stubGlobal('IntersectionObserver', class { constructor(cb: Watch['cb']) { watches.push({ cb }); } observe() {} disconnect() {} });
  HTMLMediaElement.prototype.play = play;
  HTMLMediaElement.prototype.pause = pause;
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

describe('decorative video', () => {
  it('downloads nothing until it is near the screen, then plays only while seen', async () => {
    device();
    await act(async () => root.render(<LazyVideo src="/a.mp4" poster="/a.webp" />));
    const v = host.querySelector('video')!;
    expect(v.getAttribute('src')).toBeNull();
    expect(v.getAttribute('preload')).toBe('none');
    expect(v.getAttribute('poster')).toBe('/a.webp');
    await see(true);
    expect(v.getAttribute('src')).toBe('/a.mp4');
    expect(play).toHaveBeenCalled();
    await see(false);
    expect(pause).toHaveBeenCalled();
  });

  it('stays a picture for people who asked for less motion', async () => {
    device({ calm: true });
    await act(async () => root.render(<LazyVideo src="/a.mp4" poster="/a.webp" />));
    await see(true);
    expect(host.querySelector('video')!.getAttribute('src')).toBeNull();
  });
});

describe('dot background', () => {
  it('is a plain pattern with no canvas and no animation on a phone', async () => {
    device();
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    await act(async () => root.render(<DotGrid dotSize={2} gap={15} baseColor="#1E3A78" />));
    expect(host.querySelector('canvas')).toBeNull();
    expect((host.querySelector('.dot-grid__wrap') as HTMLElement).style.backgroundSize).toBe('17px 17px');
    expect(raf).not.toHaveBeenCalled();
  });

  it('keeps the live canvas for a mouse', async () => {
    device({ mouse: true });
    vi.stubGlobal('Path2D', class { arc() {} });
    await act(async () => root.render(<DotGrid dotSize={2} gap={15} />));
    expect(host.querySelector('canvas')).not.toBeNull();
  });
});

describe('page rules', () => {
  const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
  it('phones scroll natively, and home and about share one wheel helper', () => {
    expect(read('lib/motion/smoothWheel.ts')).toContain('syncTouch: false');
    for (const f of ['app/HomeClient.tsx', 'app/pages/about.tsx']) expect(read(f)).not.toContain('new Lenis(');
  });
  it('every local picture and clip on the home page is small', () => {
    const files = [...read('app/HomeClient.tsx').matchAll(/(?:src|poster)="(\/[\w./-]+\.(?:png|gif|webp|jpg|mp4))"/g)].map((m) => m[1]);
    expect(files.length).toBeGreaterThan(8);
    for (const f of files) {
      const size = fs.statSync(path.join(process.cwd(), 'public', f)).size;
      expect(size, `${f} is ${size} bytes`).toBeLessThan(f.endsWith('.mp4') ? 4_000_000 : 200_000);
    }
  });
  it('nothing promises a recording we do not make', () => {
    for (const f of ['app/pages/about.tsx', 'app/user/events/view-event/view-event.client.tsx', 'lib/domTranslations.json']) {
      expect(read(f)).not.toMatch(/hour replay|\+ replays|re-watch/i);
    }
  });
});
