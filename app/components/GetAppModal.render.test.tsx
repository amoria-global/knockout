import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('./QrCodeSvg', () => ({ default: () => <svg data-testid="qr" /> }));

vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en', setLocale: vi.fn() }) }));
import fs from 'node:fs';
import GetAppModal from './GetAppModal';

let root: Root | null = null;
let host: HTMLElement | null = null;

function mount(platform: 'ios' | 'android' | null, onClose = () => {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(<GetAppModal isOpen onClose={onClose} userPlatform={platform} />));
  return host;
}

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

describe('GetAppModal', () => {
  it('iPhone: the App Store badge comes first, then Google Play', () => {
    const h = mount('ios');
    expect(h.querySelector('[data-testid="qr"]')).toBeNull();
    const labels = Array.from(h.querySelectorAll('a.sb-badge')).map((a) => a.getAttribute('aria-label'));
    expect(labels).toEqual(['Download on the App Store', 'Get it on Google Play']);
  });

  it('Android: the Google Play badge comes first, then the App Store', () => {
    const h = mount('android');
    const labels = Array.from(h.querySelectorAll('a.sb-badge')).map((a) => a.getAttribute('aria-label'));
    expect(labels).toEqual(['Get it on Google Play', 'Download on the App Store']);
  });

  it('desktop: a QR code and both store buttons', () => {
    const h = mount(null);
    expect(h.querySelector('[data-testid="qr"]')).not.toBeNull();
    expect(h.querySelectorAll('a.sb-badge')).toHaveLength(2);
  });

  it('goes through its three scenes, stops when one is chosen, and closes from the button, the backdrop and Escape', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const h = mount(null, onClose);
    const scene = () => h.querySelector('.ga-screen')!.getAttribute('data-scene');
    expect(scene()).toBe('find');
    act(() => { vi.advanceTimersByTime(4700); });
    expect(scene()).toBe('live');
    act(() => h.querySelectorAll<HTMLElement>('.ga-scenes button')[2].click());
    act(() => { vi.advanceTimersByTime(20000); });
    expect(scene()).toBe('alert');
    act(() => (h.querySelector('.ga-close') as HTMLElement).click());
    act(() => (h.querySelector('.ga-overlay') as HTMLElement).click());
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(onClose).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });

  it('gives the page back its scroll and the focus to what opened it', () => {
    const opener = document.createElement('button'); document.body.appendChild(opener); opener.focus();
    mount(null);
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.activeElement!.getAttribute('role')).toBe('dialog');
    act(() => root!.render(<GetAppModal isOpen={false} onClose={() => {}} />));
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('shows only pictures we have, and claims no speed or quality we cannot prove', () => {
    const src = fs.readFileSync('app/components/GetAppModal.tsx', 'utf8');
    for (const [, f] of src.matchAll(/'(\/landing\/[\w.-]+\.(?:webp|mp4))'/g)) expect(fs.existsSync(`public${f}`), f).toBe(true);
    expect(mount(null).textContent).not.toMatch(/0\.3s|1080|zero audio lag|RAW/i);
  });

  it('keeps its spacing out of Tailwind utilities', () => {
    // The global `* { margin: 0; padding: 0 }` is unlayered and beats Tailwind v4's layered
    // utilities, so any p-*, m-*, px-* or gap-* class here would be zeroed on a phone.
    const h = mount('ios');
    const bad = Array.from(h.querySelectorAll('[class]')).filter((el) =>
      /(^|\s)-?(p|m|px|py|pt|pb|mt|mb|ml|mr|mx|my)-\d/.test(el.getAttribute('class') ?? ''),
    );
    expect(bad).toHaveLength(0);
  });
});
