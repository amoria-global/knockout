import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { createLens } from './lens';

/** A graphics context that records what is asked of it and hands back pixels of one brightness. */
function screen(light = 200) {
  const calls: string[] = [];
  const state = { light };
  const gl = new Proxy({} as Record<string, unknown>, {
    get: (_, key: string) => {
      if (key === 'getExtension') return () => null;
      if (key === 'getProgramParameter') return () => true;
      if (key === 'isContextLost') return () => false;
      if (key === 'readPixels') return (_x: number, _y: number, _w: number, _h: number, _f: number, _t: number, out: Uint8Array) => out.fill(state.light);
      if (/^[A-Z_0-9]+$/.test(key)) return key;
      return (...a: unknown[]) => { calls.push(key); return key.startsWith('create') || key.startsWith('get') ? {} : a[0]; };
    },
  });
  const getContext = vi.fn(() => gl);
  const canvas = { width: 0, height: 0, getContext } as unknown as HTMLCanvasElement;
  return { calls, canvas, getContext, state };
}
const film = (w = 1404, h = 810) => Object.assign(document.createElement('video'), {}) && Object.defineProperties(document.createElement('video'), { videoWidth: { value: w }, videoHeight: { value: h } }) as HTMLVideoElement;
const focus = { x: 10, y: 10, r: 5, open: 1 };

describe('the hero can never be black', () => {
  it('uses a canvas that is clear, not black, while it is empty', () => {
    const s = screen();
    createLens(s.canvas);
    expect(s.getContext).toHaveBeenCalledWith('webgl2', expect.objectContaining({ alpha: true }));
  });
  it('puts the last picture back at once when the window changes size', () => {
    const s = screen(), lens = createLens(s.canvas)!;
    lens.size(100, 50);
    expect(s.calls).not.toContain('drawArrays');
    lens.draw(film(), true, focus);
    s.calls.length = 0;
    lens.size(100, 50);
    expect(s.calls).toEqual([]);
    lens.size(120, 60);
    expect(s.calls).toContain('drawArrays');
  });
  it('says so when there is nothing to draw, and knows a black frame from a picture', () => {
    const s = screen(), lens = createLens(s.canvas)!;
    lens.size(100, 50);
    expect(lens.draw(film(0, 0), true, focus)).toBe(false);
    expect(lens.draw(film(), false, focus)).toBe(false);
    expect(lens.draw(film(), true, focus)).toBe(true);
    expect(lens.real()).toBe(true);
    s.state.light = 6;
    expect(lens.real()).toBe(false);
  });
  it('keeps the still pictures under the film', () => {
    expect(fs.readFileSync('app/landing/landing.css', 'utf8')).not.toMatch(/\[data-film\][^{]*img[^{]*\{[^}]*(visibility|opacity|display)/);
  });
});
