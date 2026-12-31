import fs from 'node:fs';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alternates } from '@/lib/i18n/paths';
import { isServerPage } from '@/lib/seo/serverPages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/user/hall-of-fame' }));
vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en' }) }));
vi.mock('../components/navbar', () => ({ default: () => null }));
vi.mock('../components/footer', () => ({ default: () => null }));
vi.mock('./ring', () => ({ buildRing: () => null, chime: vi.fn() }));
vi.mock('./wall', () => ({ buildWall: () => null }));
import { HALL } from './copy';
import Hall, { EVENT, IGIHE } from './Hall';
import { keepNote, takeNote } from './note';
import { hallMetadata } from './server';

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  push.mockClear(); sessionStorage.clear();
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });
const show = (x: ReactNode) => act(async () => root.render(x));
const button = (t: string) => [...host.querySelectorAll('button')].find((b) => b.textContent!.startsWith(t))!;
const flat = (x: unknown): string[] => (typeof x === 'string' ? [x] : typeof x === 'function' ? [String((x as (...a: string[]) => string)('A', 'B'))] : x && typeof x === 'object' ? Object.values(x).flatMap(flat) : []);

describe('the hall of fame', () => {
  it('keeps everything the old page led to', async () => {
    await show(<Hall />);
    const hrefs = [...host.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    for (const h of ['#umudende', '#igihe', '#free', EVENT, IGIHE.site, IGIHE.instagram, '/user/contact_us']) expect(hrefs, h).toContain(h);
    expect(host.querySelectorAll('details')).toHaveLength(6);
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    for (const id of ['umudende', 'igihe', 'free']) expect(host.querySelector(`#${id}`), id).not.toBeNull();
    for (const img of host.querySelectorAll('.hf-tile img, .hf-neck img, .hf-sign img')) expect(fs.existsSync(`public${img.getAttribute('src')}`), String(img.getAttribute('src'))).toBe(true);
  });
  it('engraves a name at once and takes it along to the contact page, never in the address', async () => {
    await show(<Hall />);
    const input = host.querySelector<HTMLInputElement>('#free input')!;
    act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Inyange'); input.dispatchEvent(new Event('input', { bubbles: true })); });
    act(() => button('Hotels').click());
    expect(host.querySelector('.hf-brass p')!.textContent).toBe('Inyange'); expect(host.querySelector('.hf-brass small')!.textContent).toBe('Hotels');
    act(() => button('Talk to us').click());
    expect(push).toHaveBeenCalledWith('/user/contact_us');
    expect(takeNote()).toEqual({ subject: 'Partnership: Inyange', message: expect.stringContaining('Hotels') });
    expect(takeNote()).toBeNull();
  });
  it('does not offer a field that has a partner', async () => { await show(<Hall />); expect(button('Media and press').disabled).toBe(true); });
  it('goes to the contact page without a note when no name was written', async () => { await show(<Hall />); act(() => button('Talk to us').click()); expect(push).toHaveBeenCalled(); expect(takeNote()).toBeNull(); });
  it('takes no note that is not one', () => { sessionStorage.setItem('ck-contact-note', '{"subject":1}'); expect(takeNote()).toBeNull(); keepNote({ subject: 'x'.repeat(400), message: 'm' }); expect(takeNote()!.subject).toHaveLength(150); });
});

describe('its words', () => {
  it('are complete in the three languages and claim nothing we cannot show', () => {
    const shape = (x: unknown): unknown => (Array.isArray(x) ? x.map(shape) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x);
    for (const l of ['en', 'fr', 'es'] as const) {
      expect(shape(HALL[l])).toEqual(shape(HALL.en));
      // The stream had a few dozen guests. The old page said thousands, across the globe, and viral.
      expect(flat(HALL[l]).join(' ')).not.toMatch(/[–—]|thousand|milliers|miles de|viral|amoria connek/i);
    }
  });
  it('have an address in each language, read by search engines', () => {
    for (const [l, at] of [['en', '/user/hall-of-fame'], ['fr', '/fr/user/hall-of-fame'], ['es', '/es/user/hall-of-fame']] as const) {
      const m = hallMetadata(l); expect(m.alternates).toEqual(alternates('/user/hall-of-fame', l)); expect((m.alternates as { canonical: string }).canonical).toBe(at); expect(isServerPage(at)).toBe(true);
      expect(String(m.title).length).toBeLessThan(62); expect(String(m.description).length).toBeLessThan(172);
    }
  });
});
