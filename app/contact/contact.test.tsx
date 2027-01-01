import fs from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alternates } from '@/lib/i18n/paths';
import { isServerPage } from '@/lib/seo/serverPages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const send = vi.fn();
vi.mock('@/lib/APIs/public', () => ({ contactUs: (...a: unknown[]) => send(...a) }));
vi.mock('@/lib/notifications/ToastProvider', () => ({ useToast: () => ({ isOnline: true }) }));
vi.mock('../providers/LanguageProvider', async () => ({ LanguageContext: (await import('react')).createContext(undefined), useLanguage: () => ({ locale: 'en' }) }));
vi.mock('../components/navbar', () => ({ default: () => null }));
vi.mock('../components/footer', () => ({ default: () => null }));
vi.mock('./map', () => ({ buildStreets: () => null }));
import { keepNote } from '../hall/note';
import { ANSWERS } from '../help/answers';
import { desk } from './clock';
import Contact, { WAYS } from './Contact';
import { CONTACT_COPY } from './copy';
import { contactMetadata } from './server';

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  send.mockReset(); sessionStorage.clear(); window.scrollTo = vi.fn() as never;
  // Less motion, so that nothing waits for the flight.
  window.matchMedia = (() => ({ matches: true, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof IntersectionObserver;
  globalThis.fetch = vi.fn(async () => ({ json: async () => ({}) })) as never;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });
const fill = (sel: string, t: string) => act(async () => { const i = host.querySelector<HTMLInputElement>(sel)!; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i), 'value')!.set!.call(i, t); i.dispatchEvent(new Event('input', { bubbles: true })); });
const post = () => act(async () => { host.querySelector<HTMLFormElement>('.ct-sheet')!.requestSubmit(); await new Promise((r) => setTimeout(r, 30)); });
const write = async () => { await fill('input[name=name]', 'Aline Uwase'); await fill('input[name=email]', 'qa@example.com'); await fill('textarea', 'Hello from a test.'); };

describe('the letter', () => {
  it('asks for what is missing and sends nothing', async () => { await act(async () => root.render(<Contact />)); await post(); expect(host.querySelectorAll('.ct-row small')).toHaveLength(4); expect(send).not.toHaveBeenCalled(); });
  it('sends what was written, with what another page kept, and says when it arrived', async () => {
    keepNote({ subject: 'zebra crossing', message: '' }); send.mockResolvedValue({ success: true });
    await act(async () => root.render(<Contact />)); await write(); await post();
    await vi.waitFor(() => expect(host.querySelector('.ct-there')).not.toBeNull(), 6000);
    expect(send).toHaveBeenCalledWith({ fullName: 'Aline Uwase', email: 'qa@example.com', phone: '-', subject: 'zebra crossing', message: 'Hello from a test.' }); expect(host.querySelector('.ct-there')!.textContent).toContain('qa@example.com');
  }, 10000);
  it('keeps every word when it could not be sent', async () => {
    send.mockResolvedValue({ success: false, error: 'Too many messages' }); await act(async () => root.render(<Contact />)); await fill('input[name=subject]', 'A question'); await write(); await post();
    await vi.waitFor(() => expect(host.querySelector('.ct-wrong')?.textContent).toContain('Too many messages'), 6000); expect(host.querySelector('textarea')!.value).toBe('Hello from a test.');
  }, 10000);
});

describe('the desk', () => {
  it('knows when we are there, in Kigali, whatever the clock of the visitor', () => {
    expect(desk(new Date('2027-01-04T07:00:00Z'), 60)).toMatchObject({ time: '09:00', open: true });
    expect(desk(new Date('2027-01-04T17:00:00Z'), 60)).toMatchObject({ time: '19:00', open: false, back: 'tomorrow' });
    expect(desk(new Date('2027-01-04T04:00:00Z'), 120)).toMatchObject({ open: false, back: 'today', yours: null });
    // Saturday and Sunday are days like the others.
    for (const d of ['02', '03']) { expect(desk(new Date(`2027-01-${d}T16:59:00Z`), 60)).toMatchObject({ time: '18:59', open: true }); expect(desk(new Date(`2027-01-${d}T17:00:00Z`), 60).back).toBe('tomorrow'); }
  });
});

describe('the page', () => {
  it('keeps every way to reach us, names the makers of the map, and links to answers that exist', async () => {
    await act(async () => root.render(<Contact />)); const hrefs = [...host.querySelectorAll('a')].map((a) => a.getAttribute('href')!);
    for (const w of Object.values(WAYS)) expect(hrefs).toContain(w.href); expect(hrefs).toContain('https://www.openstreetmap.org/copyright');
    const ids = hrefs.filter((h) => h.includes('#')).map((h) => h.split('#')[1]); expect(ids).toHaveLength(3); for (const id of ids) expect(ANSWERS.en.some((a) => a.id === id), id).toBe(true);
    for (const f of ['kigali.json', 'stamp.webp']) expect(fs.existsSync(`public/contact/${f}`)).toBe(true);
  });
  it('speaks three languages and promises no time we cannot hold', () => {
    const shape = (x: unknown): unknown => (Array.isArray(x) ? x.map(shape) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x);
    for (const l of ['en', 'fr', 'es'] as const) { expect(shape(CONTACT_COPY[l])).toEqual(shape(CONTACT_COPY.en)); expect(JSON.stringify(CONTACT_COPY[l])).not.toMatch(/[–—]|24h|24 h|within 24|24\/7|amoria connek/i); const m = contactMetadata(l), at = (l === 'en' ? '' : `/${l}`) + '/user/contact_us'; expect(m.alternates).toEqual(alternates('/user/contact_us', l)); expect(isServerPage(at)).toBe(true); expect(String(m.title).length).toBeLessThan(62); expect(String(m.description).length).toBeLessThan(172); }
  });
});
