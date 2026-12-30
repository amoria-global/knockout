import { existsSync, statSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { filmFor, forgetLine, line, measured, onStall, stumbled } from './line';

const net = (connection?: object) => Object.defineProperty(navigator, 'connection', { value: connection, configurable: true });
beforeEach(() => forgetLine());
afterEach(() => { net(undefined); vi.useRealTimers(); });
const file = (kb: number, s: number) => ({ transferSize: kb * 1024, responseStart: 0, responseEnd: s * 1000 });

describe('the line', () => {
  it('is taken from what the browser says', () => {
    net({ effectiveType: '4g', downlink: 9 }); expect(line()).toBe('good');
    net({ effectiveType: '3g', downlink: 1.2 }); expect(line()).toBe('slow');
    net({ effectiveType: '4g', downlink: .8 }); expect(line()).toBe('slow');
    net({ effectiveType: '2g' }); expect(line()).toBe('saving');
    net({ effectiveType: '4g', downlink: 9, saveData: true }); expect(line()).toBe('saving');
  });
  it('is measured on an iPhone, which says nothing', () => {
    expect(measured([file(100, 1), file(100, 1)])).toBeNull();
    expect(measured([file(100, 1), file(200, 1), file(300, 1)])).toBeCloseTo(300);
    expect(measured([file(2, .001), file(1, .001), file(3, .001)])).toBeNull();
  });
  it('steps down when a film stood still, and does not climb back in the same visit', () => { net({ effectiveType: '4g', downlink: 9 }); stumbled(); expect(line()).toBe('slow'); stumbled(); expect(line()).toBe('saving'); });
});

describe('the film', () => {
  it('has a small twin that is there and is small', () => {
    for (const f of ['/landing/hero-wide', '/landing/hero-tall', '/wishes/camera']) {
      expect(filmFor(`${f}.mp4`, 'good')).toBe(`${f}.mp4`); expect(filmFor(`${f}.webm`, 'slow')).toBe(`${f}-s.mp4`); expect(filmFor(`${f}.mp4`, 'saving')).toBeNull();
      expect(existsSync(`public${f}-s.mp4`)).toBe(true); expect(statSync(`public${f}-s.mp4`).size).toBeLessThan(1_900_000);
    }
    expect(filmFor('/landing/ev-choir.mp4', 'slow')).toBe('/landing/ev-choir.mp4');
  });
  it('is only given up when it really stands still', () => {
    vi.useFakeTimers(); const v = document.createElement('video'), act = vi.fn(); Object.defineProperty(v, 'paused', { value: false }); const off = onStall(v, act);
    v.dispatchEvent(new Event('waiting')); vi.advanceTimersByTime(1000); v.dispatchEvent(new Event('timeupdate')); vi.advanceTimersByTime(5000); expect(act).not.toHaveBeenCalled();
    v.dispatchEvent(new Event('waiting')); vi.advanceTimersByTime(3000); expect(act).toHaveBeenCalledTimes(1); off();
  });
});
