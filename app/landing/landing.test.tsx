import fs from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import { withWork, work, type Card } from './cards';
import { COPY } from './copy';
import { byPrice, looksLikeLogo } from './feature';
import { QUESTIONS } from './faq';
import FindYourself from './FindYourself';
import Hero, { along } from './Hero';
import { lastGood } from './data';
import { cover } from './lens';
import Now, { pickEvents } from './Now';
import Pay from './Pay';
import Title from './Title';
import { WALL } from './wall';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let locale = 'en';
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale }) }));

const text = (html: string) => html.replace(/<[^>]+>/g, '');
const flat = (o: unknown): string[] => (typeof o === 'string' ? [o] : typeof o === 'function' ? [o(1), o(5), o('X')] : o && typeof o === 'object' ? Object.values(o).flatMap(flat) : []);

describe('the first answer from the server', () => {
  it('already holds the headline, with real spaces, and both buttons', () => {
    const html = renderToString(<Hero />);
    expect(text(/<h1[^>]*>(.*?)<\/h1>/.exec(html)![1])).toBe('Come into focus.');
    expect(html).toContain('href="/user/find-my-photos"');
    expect(html).toContain('href="/user/photographers"');
  });
});

describe('words', () => {
  it('are complete in three languages, with no dash used as punctuation', () => {
    const count = flat(COPY.en).length;
    for (const l of ['en', 'fr', 'es'] as const) {
      expect(flat(COPY[l]).length, l).toBe(count);
      for (const s of flat(COPY[l])) { expect(s.trim(), l).not.toBe(''); expect(s).not.toMatch(/[–—]/); }
    }
  });
  it('promise no more about money than the backend does, and claim no rating', () => {
    expect(COPY.en.pay.title).toMatch(/^Part of your payment/);
    expect(flat(COPY.en).join(' ')).not.toMatch(/guarantee|refund|4\.9|continents|satisfied/i);
  });
});

describe('find yourself', () => {
  let host: HTMLDivElement, root: Root;
  beforeEach(() => {
    vi.useFakeTimers();
    window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('has a picture for every frame on the wall', () => {
    expect(WALL).toHaveLength(30);
    for (const w of WALL) expect(fs.existsSync(`public/landing/w${w.id}.webp`), w.id).toBe(true);
  });

  it('finds the chosen guest, and a second choice replaces the first at once', () => {
    act(() => root.render(<FindYourself />));
    const guests = host.querySelectorAll<HTMLButtonElement>('.ln-guest');
    act(() => guests[0].click());
    act(() => { vi.advanceTimersByTime(300); });
    act(() => guests[1].click());
    act(() => { vi.advanceTimersByTime(2000); });
    expect(host.querySelector('[role=status]')!.textContent).toBe('5 photos found');
    expect([...host.querySelectorAll<HTMLElement>('[data-hit]')].every((e) => e.dataset.who === 'dancer')).toBe(true);
  });

  it('turns the payment ring from the keyboard and says where it is', () => {
    act(() => root.render(<Pay />));
    const ring = host.querySelector('[role=slider]')!;
    const key = (k: string) => act(() => { ring.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
    key('ArrowRight'); key('ArrowRight');
    expect(ring.getAttribute('aria-valuetext')).toBe('Held');
    key('ArrowLeft');
    expect(ring.getAttribute('aria-valuetext')).toBe('Pay');
  });
});

describe('real data', () => {
  const now = new Date('2026-12-24T12:00:00').getTime();
  const ev = (id: string, eventDate: string, eventStatus = 'PUBLISHED') => ({ id, title: id, eventDate, eventStatus }) as PublicEvent;
  it('shows what comes next first, then what just ended, and drops what is long over', () => {
    const rows = pickEvents([ev('old', '2026-05-29', 'COMPLETED'), ev('late', '2027-02-20'), ev('soon', '2027-01-02'), ev('done', '2026-12-10', 'COMPLETED')], now);
    expect(rows.map((r) => [r.ev.id, r.when])).toEqual([['soon', 'soon'], ['late', 'soon'], ['done', 'old']]);
    expect(pickEvents([], now)).toEqual([]);
  });
  it('says "just ended" for two days and no longer', () => {
    const at = (iso: string) => new Date(iso).getTime();
    const e = [ev('x', '2026-11-25', 'COMPLETED')];
    expect(pickEvents(e, at('2026-11-26T12:00:00'))[0].when).toBe('past');
    expect(pickEvents(e, at('2026-12-24T12:00:00'))[0].when).toBe('old');
  });
  it('leads with work rather than a logo, and leaves out people with no picture', () => {
    const card = (id: string, pictures?: string[]) => ({ id, name: id, pictures }) as Card;
    expect(work(card('a', ['logo', 'one', 'two']))).toEqual(['one', 'two', 'logo']);
    expect(withWork([card('a'), card('b', []), card('c', ['x'])]).map((c) => c.id)).toEqual(['c']);
  });
  it('lands the picture like object-fit cover does', () => {
    expect(cover(100, 100, 200, 100)).toEqual({ w: 200, h: 100, x: -50, y: 0 });
  });
});

it('carries nothing that was only for reviewing: no switch bar, no ?live= and no made-up events', () => {
  const all = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  const files = ['app/page.tsx', ...all('app/landing'), ...all('lib/live'), 'app/components/LiveCapsule.tsx', 'app/components/navbar.tsx'].filter((n) => /\.tsx?$/.test(n) && !n.includes('.test.'));
  for (const n of files) expect(fs.readFileSync(n, 'utf8'), n).not.toMatch(/PreviewLive|holdLive|sample-1|'Sample: |get\('live'\)/);
  expect(fs.existsSync('app/landing-next')).toBe(false);
});

it('writes headings as real text with real spaces', () => {
  const html = renderToString(<Title text="Come into *focus*." />);
  expect(text(html)).toBe('Come into focus.');
  for (const l of ['en', 'fr', 'es'] as const) for (const w of flat(COPY[l])) expect((w.match(/[*]/g) ?? []).length % 2, w).toBe(0);
});

it('knows a logo from a photo', () => {
  const flatLogo = Buffer.alloc(40 * 40 * 3, 10);
  const photo = Buffer.from(Array.from({ length: 40 * 40 * 3 }, (_, i) => (i * 7919) % 251));
  expect(looksLikeLogo(flatLogo)).toBe(true);
  expect(looksLikeLogo(photo)).toBe(false);
});

it('mixes low, middle and high prices on the first sheet', () => {
  const card = (id: string, usd: number) => ({ id, name: id, startingPriceUsd: usd }) as unknown as Card;
  expect(byPrice([card('a', 40), card('b', 50), card('c', 900), card('d', 200)]).map((x) => x.id)).toEqual(['a', 'd', 'c', 'b']);
});

it('keeps the last good answer when the server is slow, but not for ever', () => {
  const t = 1_000_000;
  expect(lastGood('x', null, t)).toBeNull();
  expect(lastGood('x', [1], t)).toEqual([1]);
  expect(lastGood('x', null, t + 3_600_000)).toEqual([1]);
  expect(lastGood('x', null, t + 7 * 3_600_000)).toBeNull();
});

it('keeps the focus on the face between two marks', () => {
  const at: [number, number, number][] = [[1, 0.2, 0.4], [2, 0.4, 0.2]];
  expect(along(at, 0)).toEqual([0.2, 0.4]);
  expect(along(at, 1.5).map((n) => +n.toFixed(2))).toEqual([0.3, 0.3]);
  expect(along(at, 9)).toEqual([0.4, 0.2]);
});

it('takes every heading and button size from the shared list', () => {
  const css = fs.readFileSync('app/landing/landing.css', 'utf8');
  for (const b of ['.ln-btn', '.ln-btn-2', '.ln-chip', '.ln-seg button', '.wm-go button, .wm-chips button']) expect(css.split('\n').find((l) => l.startsWith(`${b} {`)), b).toMatch(/min-height: var\(--ck-(main|btn|pill)-h\)/);
  expect(css).toMatch(/\.ln h2 \{ font-size: var\(--ck-h2\)/);
});

it('puts past events in their own row, each leading to its photos', () => {
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const e = (id: string, d: number, eventStatus: string) => ({ id, title: id, eventDate: day(d), eventStatus }) as PublicEvent;
  const html = renderToString(<Now events={[e('gone', -9, 'COMPLETED'), e('next', 9, 'PUBLISHED')]} explore={[]} />);
  const [upcoming, past] = html.split('ln-gone');
  expect(upcoming).toContain('view-event?id=next');
  expect(upcoming).not.toContain('gone');
  expect(past + html).toContain('/user/find-my-photos?eventId=gone');
});

it('answers the same questions in every language', () => {
  const n = QUESTIONS.en.faq.length;
  for (const l of ['fr', 'es'] as const) {
    expect(QUESTIONS[l].faq.length).toBe(n);
    QUESTIONS[l].faq.forEach((x, i) => { expect(x.q).not.toBe(QUESTIONS.en.faq[i].q); expect(x.q + x.a).not.toMatch(/[\u2013\u2014]/); });
  }
});

it('gives every colour token of the page a night value', () => {
  const names = (css: string, from: string) => new Set((css.slice(css.indexOf(from), css.indexOf('}', css.indexOf(from))).match(/--[a-z-]+(?=:)/g) ?? []));
  const day = names(fs.readFileSync('app/landing/landing.css', 'utf8'), '.ln {'), night = names(fs.readFileSync('app/landing/dark.css', 'utf8'), '.ln {');
  const same = ['--deep', '--pink', '--coral', '--logo', '--out', '--side', '--gap'];
  expect([...day].filter((n) => !night.has(n) && !same.includes(n))).toEqual([]);
});

it('the map zooms by its two buttons only, and cannot be dragged', () => {
  const src = fs.readFileSync('app/landing/Where.tsx', 'utf8');
  expect(src).not.toMatch(/onPointer(Down|Move)|onDoubleClick|addEventListener\('wheel'/);
  expect(src).toContain('c.where.closer');
  expect(src).toContain('c.where.further');
});

it('never defines a colour by itself, which would quietly switch off the rule that uses it', () => {
  const css = fs.readFileSync('app/landing/landing.css', 'utf8') + fs.readFileSync('app/landing/dark.css', 'utf8');
  for (const [, name, value] of css.matchAll(/(--[a-z-]+):([^;}]+)[;}]/g)) expect(value, name).not.toContain(`var(${name})`);
});

it('may fetch pictures from the backend on the server, where that is a local address, and only from our own hosts', () => {
  const config = fs.readFileSync('next.config.ts', 'utf8');
  expect(config).toContain('dangerouslyAllowLocalIP: true');
  expect([...config.matchAll(/hostname: '([^']+)'/g)].map((m) => m[1])).toEqual(['backend.connekyt.com', '**.r2.cloudflarestorage.com']);
});

it('is the public home page, open to search engines', () => {
  const page = fs.readFileSync('app/page.tsx', 'utf8');
  expect(page).toContain('<Landing');
  expect(page).toContain('canonical: "/"');
  expect(page).not.toContain('index: false');
});
