import fs from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import { pickWorks } from '@/lib/nav/navPictures';
import { SITE_COPY } from './siteCopy';
import { eventKinds, nextEvents } from './useNavData';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let path = '/user/events', search = '';
let auth: { user: unknown; isAuthenticated: boolean; logout: () => void } = { user: null, isAuthenticated: false, logout: vi.fn() };
const subscribe = vi.fn(async () => ({ success: true }));
vi.mock('next/navigation', () => ({ usePathname: () => path, useRouter: () => ({ push: vi.fn() }), useSearchParams: () => new URLSearchParams(search) }));
vi.mock('next-intl', () => ({ useTranslations: () => Object.assign((k: string) => k, { has: () => false }) }));
vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en', setLocale: vi.fn() }) }));
vi.mock('../providers/AuthProvider', () => ({ useAuth: () => auth }));
vi.mock('@/lib/notifications/ToastProvider', () => ({ useToast: () => ({ showBanner: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn(), isOnline: true }) }));
vi.mock('@/lib/APIs/public', () => ({
  getPublicEvents: vi.fn(async () => ({ success: false })),
  getPhotographerFilterOptions: vi.fn(async () => ({ success: true, data: { categories: ['Wedding', 'Portrait'] } })),
  newsletterSubscribe: (...a: unknown[]) => subscribe(...(a as [])),
}));
vi.mock('@/lib/APIs/public/get-events/route', () => ({ getPublicEvents: vi.fn(async () => ({ success: false })) }));
import Footer from './footer';
import Going from './Going';
import Navbar from './navbar';

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  path = '/user/events'; search = ''; auth = { user: null, isAuthenticated: false, logout: vi.fn() };
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });
const hrefs = () => [...host.querySelectorAll('a')].map((a) => a.getAttribute('href'));

describe('navbar', () => {
  it('keeps every place it led to before', async () => {
    await act(async () => root.render(<Navbar />));
    for (const h of ['/', '/user/find-my-photos', '/user/photographers', '/user/events', '/explore', '/user/about', '/user/hall-of-fame', '/user/donations', '/user/photographers?category=wedding',
      '/user/auth/login?redirect=%2Fuser%2Fevents', '/user/auth/signup?redirect=%2Fuser%2Fevents']) expect(hrefs(), h).toContain(h);
    expect(host.querySelector('.nv-links [aria-current="page"]')!.textContent).toBe('Events');
  });

  it('opens a panel from the keyboard, and Escape closes it and gives focus back', async () => {
    await act(async () => root.render(<Navbar />));
    const arrow = host.querySelector<HTMLButtonElement>('.nv-arrow')!;
    act(() => arrow.click());
    expect(arrow.getAttribute('aria-expanded')).toBe('true');
    expect(host.querySelector('#nv-panel')!.textContent).toContain('Portrait');
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(arrow.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(arrow);
  });

  it('holds the page still while the phone menu is open, and lets it go again', async () => {
    await act(async () => root.render(<Navbar />));
    const burger = host.querySelector<HTMLButtonElement>('.nv-burger')!;
    act(() => burger.click());
    expect(document.body.style.overflow).toBe('hidden');
    act(() => burger.click());
    expect(document.body.style.overflow).toBe('');
  });

  it('closes the phone menu at the touch of a link, also of one to the page they are on, and says where they are going', async () => {
    await act(async () => root.render(<><Navbar /><Going /></>));
    const burger = host.querySelector<HTMLButtonElement>('.nv-burger')!, tap = (sel: string) => act(() => { host.querySelector<HTMLElement>(sel)!.click(); });
    // The page itself does not go anywhere in a test.
    host.addEventListener('click', (e) => e.preventDefault());
    act(() => burger.click());
    tap('.nv-sheet .nv-sheet-find');
    expect(burger.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector('.gg-name')!.textContent).toBe('Opening Find My Photos');
    path = '/user/find-my-photos';
    await act(async () => root.render(<><Navbar /><Going /></>));
    expect(host.querySelector('.gg')).toBeNull();
    // A kind of the page they are on changes only what stands behind the "?".
    act(() => burger.click());
    tap('.nv-sheet a[href="/user/photographers?category=wedding"]');
    expect(burger.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector('.gg')).not.toBeNull();
    search = 'category=wedding';
    await act(async () => root.render(<><Navbar /><Going /></>));
    expect(host.querySelector('.gg')).toBeNull();
    // Outside the menu only the line runs.
    tap('.nv-links a[href="/explore"]');
    expect(host.querySelector('.gg-line')).not.toBeNull();
    expect(host.querySelector('.gg-next')).toBeNull();
  });

  it('offers a viewer no dashboard, and everybody else one', async () => {
    auth = { ...auth, isAuthenticated: true, user: { firstName: 'A', lastName: 'B', email: 'a@b.c', customerType: 'Viewer' } };
    await act(async () => root.render(<Navbar />));
    expect(host.textContent).not.toContain('Dashboard');
    auth = { ...auth, user: { firstName: 'A', lastName: 'B', email: 'a@b.c', customerType: 'Client' } };
    await act(async () => root.render(<Navbar key="2" />));
    expect(host.textContent).toContain('Dashboard');
    expect(hrefs().some((h) => h?.startsWith('/user/auth/'))).toBe(false);
  });

  it('is the same on every page: the switch is there, and a page without a dark version is marked and left again', async () => {
    const html = document.documentElement;
    localStorage.clear();
    path = '/user/events';
    await act(async () => root.render(<Navbar />));
    expect(host.querySelector('.nv-theme')).toBeTruthy();
    expect([html.dataset.ckTheme, html.hasAttribute('data-ck-plain')]).toEqual(['dark', true]);
    await act(async () => root.render(<Navbar themed />));
    expect(host.querySelector('.nv-theme')).toBeTruthy();
    expect(html.hasAttribute('data-ck-plain')).toBe(false);
  });
});

describe('the events menu', () => {
  const now = new Date('2026-12-24T12:00:00').getTime();
  const ev = (o: Partial<PublicEvent>) => ({ id: 'x', title: 'X', eventDate: '2027-01-01', eventStatus: 'PUBLISHED', ...o }) as PublicEvent;
  const cat = (name: string) => ({ id: name, name });
  it('puts live kinds first and forgets what ended more than two days ago', () => {
    const r = eventKinds([ev({ eventCategory: cat('Birthday') }), ev({ eventCategory: cat('Concert'), eventStatus: 'ONGOING', hasLiveStream: true, eventDate: '2026-12-24' }),
      ev({ eventCategory: cat('Sports'), eventStatus: 'COMPLETED', eventDate: '2026-05-01', updatedAt: '2026-05-02' })], now);
    expect(r).toEqual({ kinds: [{ value: 'concert', live: true, photo: null }, { value: 'birthday', live: false, photo: null }], anyLive: true });
  });
  it('names events that were given no kind instead of saying there is nothing', () => {
    expect(eventKinds([ev({ title: 'BEN & RAYA', eventCategory: null })], now).kinds).toEqual([]);
    expect(nextEvents([ev({ id: '2', title: 'Later', eventDate: '2027-03-01' }), ev({ id: '1', title: 'BEN & RAYA' })]).map((e) => e.title)).toEqual(['BEN & RAYA', 'Later']);
  });
});

describe('the pictures beside the menus', () => {
  const card = (id: string, specialties: string[], pictures: string[]) => ({ id, name: id, specialties, pictures }) as never;
  it('shows a different photographer for each kind, specialists first, and never a logo', async () => {
    const both = card('both', ['Wedding', 'Fashion', 'Product'], ['b0', 'b1']), only = card('only', ['Fashion'], ['logo', 'f1']);
    const got = await pickWorks([['Fashion', [both, only]], ['Wedding', [both]], ['Product', [both]]], async (u) => u !== 'logo');
    expect(got).toEqual({ fashion: 'f1', wedding: 'b1' });
  });
  it('takes an event\u2019s own cover, and has a file for every page that has a fixed one', () => {
    expect(nextEvents([ev1])[0].photo).toBe('cover.jpg');
    const src = fs.readFileSync('app/components/navbar.tsx', 'utf8');
    expect(src).not.toContain('/landing/ev-');
    const files = [...src.matchAll(/'(\/nav\/[a-z]+\.webp)'/g)].map((m) => m[1]);
    expect(files).toHaveLength(7);
    for (const f of files) expect(fs.existsSync(`public${f}`), f).toBe(true);
  });
  const ev1 = { id: '1', title: 'A', eventDate: '2027-01-01', eventStatus: 'PUBLISHED', eventPhoto: 'cover.jpg' } as PublicEvent;
});

describe('footer', () => {
  it('keeps every link, and no longer offers How it works, on the home page either', async () => {
    await act(async () => root.render(<Footer />));
    for (const h of ['/user/photographers', '/user/events', '/user/hall-of-fame', '/user/auth/signup?userType=Photographer', '/user/guide', '/user/about', '/user/contact_us',
      'https://www.amoriaglobal.com/', '/user/donations', '/user/help-center', '/user/privacy-policy', '/user/terms-of-service', '/user/trust-safety',
      'https://www.instagram.com/connekyt/', 'https://x.com/connekyt', 'https://www.linkedin.com/in/amoria-connekyt-b73b013b9/']) expect(hrefs(), h).toContain(h);
    const titles = [...host.querySelectorAll('.ft-col h2')].map((h) => h.textContent); expect(titles).toEqual(['For Users', 'Company', 'Support', 'Legal']);
    expect(hrefs().join(' '), 'deleting an account is a section of the Privacy Policy').not.toContain('delete-account');
    for (const col of host.querySelectorAll('.ft-col')) expect(col.querySelectorAll('a').length).toBeGreaterThan(2);
    path = '/';
    await act(async () => root.render(<Footer key="home" />));
    expect(hrefs().join(' ')).not.toContain('how-it-works');
  });

  it('signs an address up and says so', async () => {
    await act(async () => root.render(<Footer />));
    const input = host.querySelector('input')!;
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, ' a@b.rw '); input.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(subscribe).toHaveBeenCalledWith({ email: 'a@b.rw' });
    expect(host.textContent).toContain(SITE_COPY.en.footer.ok);
  });
});

it('the words are complete in three languages', () => {
  const flat = (o: unknown): string[] => (typeof o === 'string' ? [o] : typeof o === 'function' ? [o('X')] : Object.values(o as object).flatMap(flat));
  const n = flat(SITE_COPY.en).length;
  for (const l of ['en', 'fr', 'es'] as const) { expect(flat(SITE_COPY[l]).length).toBe(n); for (const s of flat(SITE_COPY[l])) { expect(s.trim()).not.toBe(''); expect(s).not.toMatch(/[\u2013\u2014]/); } }
});
