import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en', setLocale: vi.fn() }) }));
import InstallSheet, { firstScene } from './InstallSheet';
import { SITE_COPY } from './siteCopy';

const c = SITE_COPY.en.install;
let host: HTMLDivElement, root: Root;
const did = { onStore: vi.fn((e?: React.SyntheticEvent) => e?.preventDefault()), onOpenApp: vi.fn(), onWeb: vi.fn() };
beforeEach(() => { vi.clearAllMocks(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const show = (x: object = {}) => act(async () => { root.render(<InstallSheet phase="welcome" platform="ios" pathname="/user/find-my-photos" fromQr={false} store="https://store" {...did} {...x} />); });
const press = (label: string) => act(async () => { [...host.querySelectorAll<HTMLElement>('button, a')].find((b) => b.textContent === label)!.click(); });

describe('the app window on a phone', () => {
  it('keeps every way on: the store, the app, the web', async () => {
    await show();
    await press(c.get('App Store'));
    await press(c.have);
    await press(c.web);
    expect([did.onStore, did.onOpenApp, did.onWeb].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(did.onWeb).toHaveBeenCalledTimes(2);
  });

  it('says what happened after the app did not open and after the store, and names the store of the phone', async () => {
    await show({ phase: 'missing', platform: 'android' });
    expect(host.textContent).toContain(c.missing);
    await press(c.get('Google Play'));
    await press(c.again);
    expect(did.onOpenApp).toHaveBeenCalledTimes(1);
    await show({ phase: 'returned', platform: 'android' });
    await press(c.openApp);
    await press(c.notYet('Google Play'));
    expect(did.onOpenApp).toHaveBeenCalledTimes(2);
    expect(did.onStore).toHaveBeenCalledTimes(2);
    await show({ phase: 'checking' });
    expect(host.querySelector<HTMLButtonElement>('.aw-main')!.disabled).toBe(true);
    await press(c.web);
    expect(did.onWeb).toHaveBeenCalledTimes(1);
  });

  it('opens on what they came for, and goes on only until somebody chooses', async () => {
    expect(['/user/events/livestream/a', '/pay-to-watch', '/user/find-my-photos', '/user/events/photobooks/x', '/wish/x'].map(firstScene)).toEqual(['live', 'live', 'find', 'ready', 'ready']);
    await show();
    expect(host.querySelector('.aw-say')!.textContent).toContain(c.scenes.find[0]);
    await act(async () => { host.querySelector<HTMLElement>('.aw-bars button:nth-child(3)')!.click(); });
    expect(host.querySelector('.aw-say')!.textContent).toContain(c.scenes.ready[0]);
    expect(host.querySelector('[data-runs]')).toBeNull();
  });

  it('holds the page still and lets it go', async () => {
    await show();
    expect(document.body.style.overflow).toBe('hidden');
    await act(async () => root.render(null));
    expect(document.body.style.overflow).toBe('');
  });
});
