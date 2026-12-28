import fs from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const get = vi.fn(async (_q?: object) => ({ success: true, data: { content: [], totalElements: 0, totalPages: 0 } }) as never);
vi.mock('@/lib/APIs/public/get-photographers/route', async (orig) => ({ ...(await orig<object>()), getPhotographers: (q: object) => get(q), getPhotographerFilterOptions: async () => ({ success: false }) }));
vi.mock('../../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en' }) }));
vi.mock('../../components/navbar', () => ({ default: () => null }));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
import Card from './Card';
import { PEOPLE } from './copy';
import { cutTo, faceOf } from './crop';
import Directory from './Directory';
import { inPen, lineUp } from './roster';
import { inTurn } from './turn';
import { saturdays } from './Sentence';
import { NOTHING, readAsk, writeAsk } from './useDirectory';

const c = PEOPLE.en, FACES = JSON.parse(fs.readFileSync('app/user/photographers/faces.json', 'utf8')) as Record<string, (number | string)[]>;
const face = Object.keys(FACES).find((k) => FACES[k].length === 6 && Number(FACES[k][5]) > 90 && Number(FACES[k][2]) > 0.2 && Number(FACES[k][2]) < 0.4)!, logo = Object.keys(FACES).find((k) => FACES[k].length === 3)!;
const some = (id: string, x: object = {}) => ({ id, name: `Person ${id}`, avatar: `https://b/${face}`, pictures: ['https://b/cover.jpg', 'https://b/work.jpg'], city: 'Kigali', specialties: ['Wedding'], rating: 0, reviewCount: 0, completedEvents: 0, currentStatus: 'available', verified: false, ...x });
const crowd = (n: number) => Array.from({ length: n }, (_, i) => some(`${i}`)) as never;

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as never;
  localStorage.clear(); get.mockClear(); window.history.replaceState(null, '', '/user/photographers');
  host = document.body.appendChild(document.createElement('div')); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const show = async (n = 94) => { await act(async () => root.render(<Directory all={crowd(n)} day={1} initial={null} facts={{ categories: ['Wedding', 'Portrait'], locations: ['Kigali', 'Huye'], total: 94 }} people={[]} slugs={{ 0: 'person-zero' }} />)); };
const press = (label: string) => act(async () => { [...host.querySelectorAll<HTMLElement>('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === label || b.textContent === label)!.click(); });

describe('the photographers', () => {
  it('has everybody in the moving rows and begins the list without asking the server, each with their own address', async () => {
    await show();
    expect(get).not.toHaveBeenCalled();
    expect(new Set([...host.querySelectorAll('.pr li:not([aria-hidden]) a')].map((a) => a.getAttribute('href'))).size).toBe(94);
    // The copies that close the round are for the eye only.
    for (const a of host.querySelectorAll('.pr li[aria-hidden] a')) expect(a.getAttribute('tabindex')).toBe('-1');
    expect(host.querySelectorAll('.pc')).toHaveLength(12);
    expect(host.querySelector('.pc-open')!.getAttribute('href')).toBe('/photographers/person-zero');
    // The way to post an event stands in the list. It used to jump over the page by itself after five seconds.
    expect(host.querySelectorAll('.pi')).toHaveLength(1);
    expect(fs.readFileSync('app/user/photographers/Directory.tsx', 'utf8')).not.toContain('setTimeout');
  });

  it('claims nothing about a person that the platform does not know', async () => {
    const p = { id: '1', name: 'A B', face: null, city: 'Kigali', kinds: ['Wedding'], href: '/x', work: [] };
    const draw = (x: object) => act(async () => root.render(<Card p={{ ...p, ...x }} kept={false} onKeep={() => {}} onBook={() => {}} c={c} />));
    await draw({ rating: 0, reviews: 0, jobs: 0, verified: false });
    expect(host.querySelector('.pc-ok, .pc-rate')).toBeNull();
    expect(host.textContent).toBe('AB' + 'A B' + 'Kigali · Wedding' + 'Book');
    await draw({ rating: 4.5, reviews: 2, jobs: 3, verified: true });
    expect(host.querySelector('.pc-ok')).not.toBeNull();
    expect(host.textContent).toContain('4.5');
    expect(host.textContent).toContain('3 events done');
  });

  it('asks the server for what the sentence says, and keeps it in the address', async () => {
    await show();
    await press('What is it for? any event');
    await press('a wedding');
    expect(get).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'wedding', page: 0 }));
    expect(window.location.search).toBe('?category=wedding');
    await press('Where is it? anywhere in Rwanda');
    await press('Huye');
    expect(get).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'wedding', location: 'Huye' }));
    expect(host.textContent).toContain(c.none);
    await press(c.clear);
    expect(window.location.search).toBe('');
  });

  it('reads an address back, and nothing that does not belong there', () => {
    const a = { ...NOTHING, category: 'wedding', city: 'Kigali', on: '2027-03-12', budget: 'premium' as const, q: 'ali', sort: 'most_jobs' as const, view: 'map' as const };
    expect(readAsk(writeAsk(a))).toEqual(a);
    expect(readAsk('?category=all&budget=free&on=tomorrow&sort=drop&rating=9&view=x')).toEqual(NOTHING);
  });

  it('lets the list grow by itself and asks only after many, and then for all the rest', async () => {
    let come = () => {};
    vi.stubGlobal('IntersectionObserver', class { constructor(cb: (e: { isIntersecting: boolean; target: Element }[]) => void) { if (String(cb).includes('next')) come = () => cb([{ isIntersecting: true, target: host }]); } observe() {} disconnect() {} });
    await show();
    const cards = () => host.querySelectorAll('.pc').length, button = () => [...host.querySelectorAll('.pg-more button')].map((b) => b.textContent)[0];
    for (const n of [24, 36, 48, 60]) { expect(button()).toBeUndefined(); await act(async () => come()); expect(cards()).toBe(n); }
    expect(button()).toBe('Meet 34 more people');
    await press('Meet 34 more people');
    expect(cards()).toBe(94);
    expect(button()).toBeUndefined();
    vi.unstubAllGlobals();
  });

  it('gives everybody the front, whoever joined first or last', () => {
    const all = Array.from({ length: 94 }, (_, i) => ({ id: `id-${i}-${(i * 7919) % 101}` })), front = new Map<string, number>(), late = new Map<string, number>();
    for (let day = 0; day < 365; day++) inTurn(all, 20000 + day).forEach((p, i) => { if (i < 12) front.set(p.id, (front.get(p.id) ?? 0) + 1); if (i >= 82) late.set(p.id, (late.get(p.id) ?? 0) + 1); });
    // 12 of 94 places on 365 days: about 47 days at the front for each. Nobody has less than half of that, or more than twice.
    for (const p of all) { expect(front.get(p.id) ?? 0, p.id).toBeGreaterThan(23); expect(front.get(p.id)!, p.id).toBeLessThan(94); expect(late.get(p.id) ?? 0).toBeLessThan(94); }
    expect(inTurn(all, 5)).toEqual(inTurn([...all].reverse(), 5));
  });

  it('keeps saved people in this browser and shows them again', async () => {
    await show();
    await press(c.keep('Person 3'));
    expect(JSON.parse(localStorage.getItem('connekyt:photographers:saved:v1')!)).toMatchObject([{ id: '3', name: 'Person 3' }]);
    await press(`${c.saved} 1`);
    expect(host.querySelectorAll('.pc')).toHaveLength(1);
  });

  it('puts people in the line-up, not logos, everybody in turn, with names a pen can write', () => {
    const all = [...Array.from({ length: 30 }, (_, i) => some(`p${i}`)), some('logo', { avatar: `https://b/${logo}` }), some('new', { avatar: 'https://b/unknown.jpg' })] as never;
    const one = lineUp(all, 1), two = lineUp(all, 2);
    expect(one).toHaveLength(10);
    expect(one.map((p) => p.id)).toEqual(lineUp(all, 1).map((p) => p.id));
    expect(one.map((p) => p.id)).not.toEqual(two.map((p) => p.id));
    expect([...one, ...two].some((p) => ['logo', 'new'].includes(p.id))).toBe(false);
    expect(inPen('TUYISHIME Pierre')).toBe('Tuyishime Pierre');
    expect(inPen('KC Pictures')).toBe('KC Pictures');
  });

  it('cuts every face so that the frame is always full', () => {
    for (const k of Object.keys(FACES)) {
      const f = faceOf(`x/${k}`);
      if (!f) continue;
      for (const shape of [0.3, 0.8, 1.2]) {
        const p = Object.fromEntries(Object.entries(cutTo(f, shape)).map(([a, v]) => [a, parseFloat(v)])) as Record<'width' | 'height' | 'left' | 'top', number>;
        expect(p.left).toBeLessThanOrEqual(0); expect(p.top).toBeLessThanOrEqual(0);
        expect(p.left + p.width, k).toBeGreaterThanOrEqual(99.9); expect(p.top + p.height, k).toBeGreaterThanOrEqual(99.9);
        expect(p.width * shape / p.height, k).toBeCloseTo(f.r, 1);
      }
    }
  });

  it('knows which Saturday comes next', () => {
    expect(saturdays(new Date(2026, 11, 28))).toEqual(['2027-01-02', '2027-01-09']);
    expect(saturdays(new Date(2027, 0, 2))).toEqual(['2027-01-02', '2027-01-09']);
  });

  it('says everything in three languages', () => {
    const flat = (o: unknown): string => (typeof o === 'function' ? String(o('Kigali')) : typeof o === 'object' && o ? Object.values(o).map(flat).join(' ') : String(o));
    for (const l of ['fr', 'es'] as const) for (const k of Object.keys(c) as (keyof typeof c)[]) if (k !== 'kindName') expect(flat(PEOPLE[l][k]), `${l}.${k}`).not.toBe(flat(c[k]));
    for (const l of ['en', 'fr', 'es'] as const) expect(flat(PEOPLE[l])).not.toMatch(/[–—]/);
  });
});
