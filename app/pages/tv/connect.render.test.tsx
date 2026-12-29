import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const h = vi.hoisted(() => ({ auth: { user: { firstName: 'Ana' } as { firstName: string } | null, isAuthenticated: true, isLoading: false }, push: vi.fn(), confirm: vi.fn(), list: vi.fn(), send: vi.fn(), events: vi.fn() }));

vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: h.push }) }));
vi.mock('@/app/components/navbar', () => ({ default: () => null }));
vi.mock('@/app/providers/AuthProvider', () => ({ useAuth: () => h.auth }));
vi.mock('@/app/providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en' }) }));
vi.mock('@/lib/APIs/public', () => ({ getPublicEvents: h.events }));
vi.mock('@/lib/APIs/tv/pairing/route', async (o) => ({ ...(await o<object>()), confirmTvPairing: h.confirm }));
vi.mock('@/lib/APIs/tv/cast/route', async (o) => ({ ...(await o<object>()), listTvDevices: h.list, sendEventToTv: h.send }));
import ConnectTvPage from './connect';
import { TV_WORDS } from './copy';

let root: Root, host: HTMLDivElement;
const open = async (search: string) => { window.history.replaceState({}, '', `/user/connect-tv${search}`); await act(async () => { root.render(<ConnectTvPage />); }); };
const btn = (t: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(t)), click = async (t: string) => act(async () => { btn(t)!.click(); });
beforeEach(() => {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); localStorage.clear();
  Object.assign(h.auth, { user: { firstName: 'Ana' }, isAuthenticated: true, isLoading: false });
  h.push.mockReset(); h.confirm.mockReset().mockResolvedValue({ success: true }); h.send.mockReset().mockResolvedValue({ success: true }); h.list.mockReset().mockResolvedValue({ success: true, data: [] });
  h.events.mockReset().mockResolvedValue({ success: true, data: { content: [{ id: 'e1', title: 'Gala', eventDate: '2099-01-01', eventStatus: 'PUBLISHED' }, { id: 'e2', title: 'Old', eventDate: '2020-01-01', eventStatus: 'COMPLETED' }] } });
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe('connecting a TV', () => {
  it('fills in the code of the camera, and connects only when it is touched', async () => {
    await open('?code=ab23cd');
    expect(host.querySelector('.ct-tv')?.textContent).toContain('AB23CD');
    expect(h.confirm).not.toHaveBeenCalled();
    expect(host.textContent).toContain(TV_WORDS.en.check);
    await click(TV_WORDS.en.go);
    expect(h.confirm).toHaveBeenCalledWith('AB23CD', '');
    expect(host.textContent).toContain('Welcome, Ana');
  });
  it('without a session it goes to the sign-in and comes back with the code', async () => {
    Object.assign(h.auth, { user: null, isAuthenticated: false });
    await open('?code=AB23CD');
    await click(TV_WORDS.en.sign);
    expect(h.confirm).not.toHaveBeenCalled();
    expect(h.push).toHaveBeenCalledWith(`/user/auth/login?redirect=${encodeURIComponent('/user/connect-tv?code=AB23CD')}`);
  });
  it('after connecting, the newest TV shows an event with one touch; what is over is not offered', async () => {
    h.list.mockResolvedValue({ success: true, data: [{ id: 'old', deviceLabel: 'Bedroom', pairedAt: '2026-01-01T00:00:00Z' }, { id: 'new', deviceLabel: 'Salon', pairedAt: '2026-12-01T00:00:00Z' }] });
    await open('?code=AB23CD');
    await click(TV_WORDS.en.go);
    expect(host.textContent).not.toContain('Old');
    await click(TV_WORDS.en.show);
    expect(h.send).toHaveBeenCalledWith('new', 'e1');
    expect(host.textContent).toContain('It opens on Salon');
  });
  it('says what to do with an old code and with a wrong one', async () => {
    h.confirm.mockResolvedValueOnce({ success: false, error: 'Pairing code expired' }).mockResolvedValueOnce({ success: false, error: 'Invalid pairing code' });
    await open('?code=AB23CD'); await click(TV_WORDS.en.go);
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(TV_WORDS.en.old);
    await click(TV_WORDS.en.go);
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(TV_WORDS.en.wrong);
  });
});
