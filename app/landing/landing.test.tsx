import fs from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicEvent } from '@/lib/APIs/public/get-events/route';
import { withWork, work, type Card } from './cards';
import { COPY } from './copy';
import { byPrice, looksLikeLogo } from './feature';
import { OPEN, PAYING, QUESTIONS } from './faq';
import { homeMetadata } from './meta';
import { buildFace, front } from './faceMesh';
import FindYourself from './FindYourself';
import Hero from './Hero';
import Market from './Market';
import { lastGood } from './data';
import { cover } from './cover';
import Now, { pickEvents } from './Now';
import PayCards from '../components/PayCards';
import { away, column } from './Gallery';
import { height } from './hills';
import { daysTo, pagesBetween } from './TearOff';
import Pay from './Pay';
import Title from './Title';
import { WALL } from './wall';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let locale = 'en';
vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale }) }));

const text = (html: string) => html.replace(/<[^>]+>/g, '');
const flat = (o: unknown): string[] => (typeof o === 'string' ? [o] : typeof o === 'function' ? [o(1), o(5), o('X')] : o && typeof o === 'object' ? Object.values(o).flatMap(flat) : []);

/** The shared look and the home page's own sections, as the browser gets them. */
const BASE = fs.readFileSync('app/styles/base.css', 'utf8');
const CSS = BASE + fs.readFileSync('app/landing/landing.css', 'utf8');
const NIGHT = BASE + fs.readFileSync('app/landing/dark.css', 'utf8');

describe('the first answer from the server', () => {
  it('already holds the headline, with real spaces, and both buttons', () => {
    const html = renderToString(<Hero />);
    expect(text(/<h1[^>]*>(.*?)<\/h1>/.exec(html)![1])).toBe('Bring Moments to Life.');
    expect(html).toContain('href="/user/find-my-photos"');
    expect(html).toContain('href="/user/photographers"');
  });
});

describe('the marketplace button', () => {
  let host: HTMLDivElement, at: Root;
  beforeEach(() => { host = document.body.appendChild(document.createElement('div')); at = createRoot(host); act(() => at.render(<Market />)); });
  afterEach(() => { act(() => at.unmount()); host.remove(); });
  it('offers the photographers and the work of the creators, also before any script runs', () => {
    const html = renderToString(<Market />);
    expect([...html.matchAll(/<a href="([^"]+)".*?<b>(.*?)<\/b>/g)].map((m) => [m[1], m[2]])).toEqual([['/user/photographers', 'Find a Photographer'], ['/explore', 'Explore creators content']]);
    expect(html).toMatch(/<summary[^>]*>Explore marketplace/);
    expect(host.querySelector('details')!.open).toBe(false);
  });
  it('closes with Escape and with a press beside it, and stays open for a press inside', () => {
    const d = host.querySelector('details')!;
    d.open = true; d.querySelector('b')!.dispatchEvent(new Event('pointerdown', { bubbles: true })); expect(d.open).toBe(true);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); expect(d.open).toBe(false);
    d.open = true; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); expect(d.open).toBe(false); expect(document.activeElement).toBe(d.querySelector('summary'));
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
    expect(cover(100, 100, 200, 100, 1)).toMatchObject({ x: -100 });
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

it('takes every heading and button size from the shared list', () => {
  const css = CSS;
  for (const b of ['.ln-btn', '.ln-btn-2', '.ln-chip', '.ln-seg button', '.wm-go button, .wm-chips button']) expect(css.split('\n').find((l) => l.startsWith(`${b} {`)), b).toMatch(/min-height: var\(--ck-(main|btn|pill)-h\)/);
  expect(css).toMatch(/\.ln h2 \{ font-size: var\(--ck-h2\)/);
});

it('puts past events in their own row, each leading to its photos', () => {
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
  const e = (id: string, d: number, eventStatus: string) => ({ id, title: id, eventDate: day(d), eventStatus }) as PublicEvent;
  const html = renderToString(<Now events={[e('gone', -9, 'COMPLETED'), e('next', 9, 'PUBLISHED')]} explore={[]} />);
  const [upcoming, past] = html.split('nx-gone');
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

it('answers the six questions the owner chose in the open, in his words and his order', () => {
  const said = OPEN.map((i) => [QUESTIONS.en.faq[i].q, QUESTIONS.en.faq[i].a]);
  expect(said.map(([q]) => q)).toEqual(['How do I choose a creative?', 'When does the creative get paid?', 'What happens to my selfie?', 'How can I pay?', 'Can I use a photo in an advertisement?', 'Can I join a private stream?']);
  const his = ['Look for an event like yours in their portfolio. Confirm who will attend, what you’ll receive and when it will arrive.', 'For milestone bookings, funds are released as agreed stages are completed. Review the schedule before you confirm.',
    'Find My Photos compares your selfie with photos from the event you choose. We delete the selfie when we return your results.', 'Choose from the Mobile Money and card options shown at checkout. Check the currency and total before you confirm.',
    'A personal download doesn’t cover advertising. Ask the creator for a license that covers your campaign.', 'Open the invitation from your host. If the broadcast requires a ticket, confirm your access before it starts.'];
  his.forEach((x, n) => expect(said[n][1]).toContain(x));
});

it('gives every colour token of the page a night value', () => {
  const names = (css: string, from: string) => new Set((css.slice(css.indexOf(from), css.indexOf('}', css.indexOf(from))).match(/--[a-z-]+(?=:)/g) ?? []));
  const day = names(CSS, '.ln {'), night = names(NIGHT, '"dark"] .ln {');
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
  const css = CSS + NIGHT;
  for (const [, name, value] of css.matchAll(/(--[a-z-]+):([^;}]+)[;}]/g)) expect(value, name).not.toContain(`var(${name})`);
});

it('may fetch pictures from the backend on the server, where that is a local address, and only from our own hosts', () => {
  const config = fs.readFileSync('next.config.ts', 'utf8');
  expect(config).toContain('dangerouslyAllowLocalIP: true');
  expect([...config.matchAll(/hostname: '([^']+)'/g)].map((m) => m[1])).toEqual(['backend.connekyt.com', '**.r2.cloudflarestorage.com']);
});

it('sculpts a head with a nose in front, eyes set back, and no broken point anywhere', () => {
  expect(front(0, -0.17)).toBeGreaterThan(front(0, 0.2) + 0.15);
  expect(front(0.268, 0.085)).toBeLessThan(front(0.25, 0.24));
  const f = buildFace(), points = f.skin.length / 6;
  for (const list of [f.skin, f.loops, f.marks, f.net]) expect(list.every(Number.isFinite)).toBe(true);
  expect(Math.max(...f.solid)).toBeLessThan(points);
  expect(Math.max(...f.grid)).toBeLessThan(points);
  expect(points).toBeLessThan(65536);
  // Left and right are the same face.
  expect(front(-0.3, -0.1)).toBeCloseTo(front(0.3, -0.1), 6);
});

it('has the face search in the first answer, with its picture, before any graphics run', () => {
  const html = renderToString(<Hero />);
  expect(html).toMatch(/class="fs"[^>]*href="\/user\/find-my-photos"|href="\/user\/find-my-photos"[^>]*class="fs"/);
  expect(html).toContain('/landing/face-still.webp');
  expect(fs.readFileSync('app/landing/faceScene.ts', 'utf8')).toContain('alpha: true');
});

it('shows the ways to pay as cards that still say their names', () => {
  const html = renderToString(<PayCards />);
  expect([...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1])).toEqual(['MTN MoMo', 'Airtel Money', 'Visa', 'Mastercard']);
  // The answer the cards stand in for is still the one about paying, in every language.
  for (const l of ['en', 'fr', 'es'] as const) expect(QUESTIONS[l].faq[PAYING].a).toMatch(/^[^.]*MTN MoMo[^.]*Mastercard\. \S/);
});

it('is the public home page, open to search engines', () => {
  const page = fs.readFileSync('app/page.tsx', 'utf8');
  expect(page).toContain('<Landing');
  expect(page).toContain('homeMetadata("en")');
  for (const [l, at] of [['en', '/'], ['fr', '/fr'], ['es', '/es']] as const) {
    const m = homeMetadata(l);
    expect(m.alternates).toEqual({ canonical: at, languages: { en: '/', fr: '/fr', es: '/es', 'x-default': '/' } });
    expect(m.robots).toBeUndefined();
    // The company gave this sentence. It is longer than a result shows (about 155 signs), so what counts has to stand at the front.
    expect(String(m.description).length, l).toBeLessThan(245);
    expect(String(m.description).slice(0, 80), l).toMatch(/MediaTech.*Amoria Global Tech/);
    expect(String((m.title as { absolute: string }).absolute), l).toMatch(/^Connekyt \| .*MediaTech/);
  }
  expect(page).not.toContain('index: false');
});

it('hangs the gallery so that somebody is always in front and the circle has no gap', () => {
  expect(column(0)).toMatchObject({ x: 0, hidden: false, open: 1 });
  expect(column(1).open).toBe(0);
  // Fifteen people close the circle, so the last one hangs just left of the first. Three people make a wall with two ends.
  expect(away(14, 0, 15)).toBe(-1);
  expect(away(2, 0, 3)).toBe(2);
  // The wall curves towards the visitor on both sides.
  expect(column(4).z).toBeGreaterThan(column(2).z);
  expect(column(-3).x).toBeCloseTo(-column(3).x);
});

it('gives every moving thing its own name, so one part cannot restyle another', () => {
  const css = CSS;
  const names = [...css.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]);
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  // The count over the photo wall once shared its name with the film leader and was pulled into the corner of the hero.
  expect(css).not.toMatch(/\.ln-count \{[^}]*position: absolute/);
});

it('turns the calendar from today to the event, without missing it or taking all day', () => {
  expect(pagesBetween('2026-12-26', '2026-12-29')).toEqual(['2026-12-27', '2026-12-28', '2026-12-29']);
  const far = pagesBetween('2026-12-26', '2027-02-20');
  expect(far.at(-1)).toBe('2027-02-20');
  expect(far.length).toBeLessThanOrEqual(15);
  expect([...far].sort()).toEqual(far);
  expect(pagesBetween('2027-02-20', '2027-02-18')).toEqual(['2027-02-19', '2027-02-18']);
  expect(pagesBetween('2026-12-26', '2026-12-26')).toEqual([]);
  expect(daysTo('2026-12-26', '2027-02-20')).toBe(56);
});

it('puts the map back after the graphics chip starts over, and keeps the film dust away from it', () => {
  const read = (n: string) => fs.readFileSync(`app/landing/${n}`, 'utf8');
  for (const n of ['Where.tsx', 'FaceScan.tsx']) expect(read(n), n).toContain('webglcontextrestored');
  expect(read('world.ts')).not.toContain('loseContext');
  expect(read('FilmLeader.tsx')).toContain('willReadFrequently: true');
});

it('still draws the land and the head in a browser without 3D graphics', () => {
  const read = (n: string) => fs.readFileSync(`app/landing/${n}`, 'utf8');
  expect(read('Where.tsx')).toMatch(/if \(!points\) byHand\(\)/);
  expect(read('FaceScan.tsx')).toContain('createFlatFace');
  // Both ways of drawing the head take their pose from the same place, so they cannot drift apart.
  for (const n of ['faceScene.ts', 'faceFlat.ts']) expect(read(n), n).toContain('poseOf(m, lx, ly)');
});

it('raises Rwanda where it really is high', () => {
  const kigali = height(30.06, -1.94);
  expect(height(29.447, -1.507)).toBeGreaterThan(kigali + 1200); // Karisimbi
  expect(height(30.75, -2.1)).toBeLessThan(kigali); // the eastern plain
  expect(height(29.45, -2.2)).toBeGreaterThan(kigali + 300); // the ridge above Lake Kivu
});

it('deals a hand of four cards at every step, in every hand its own', () => {
  const html = renderToString(<Pay />);
  const hands = html.split('ln-step-say').slice(1);
  expect(hands).toHaveLength(5);
  for (const h of hands) expect(h.split('</ul>')[0].match(/<li>/g)).toHaveLength(4);
  // Two gradients with one name would paint a card in another card's colours.
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  expect(ids.filter((x, i) => ids.indexOf(x) !== i)).toEqual([]);
  for (const src of [...html.matchAll(/src="(\/landing\/step-[^"]+)"/g)].map((m) => m[1])) expect(fs.existsSync(`public${src}`), src).toBe(true);
});

it('names no feature that is not built, in any language', () => {
  const said = (['en', 'fr', 'es'] as const).flatMap((l) => [...flat(COPY[l]), ...QUESTIONS[l].faq.flatMap((x) => [x.q, x.a])]).join(' ');
  expect(said).not.toMatch(/memory book|ai studio|voice note/i);
});

it('has a place on the page for every link that jumps within it', () => {
  const src = fs.readdirSync('app/landing').filter((n) => /\.tsx$/.test(n) && !n.includes('.test.')).map((n) => fs.readFileSync(`app/landing/${n}`, 'utf8')).join('');
  const to = [...src.matchAll(/["']#([a-z-]+)["']/g)].map((m) => m[1]).filter((id) => !/^[a-f]{3,6}$/.test(id)); // not the colours
  expect(to.length).toBeGreaterThan(5);
  for (const id of to) expect(src, id).toContain(`id="${id}"`);
});

it('shows the hero film as it was made: played by the browser, nothing drawn over it by hand, the still kept under it', () => {
  const hero = fs.readFileSync('app/landing/Hero.tsx', 'utf8');
  expect(hero).not.toMatch(/getContext|<canvas|filter/);
  for (const s of ['wide', 'tall']) for (const e of ['webm', 'mp4', 'avif', 'webp']) expect(fs.existsSync(`public/landing/hero-${s}.${e}`), `${s}.${e}`).toBe(true);
  expect(CSS).not.toMatch(/\[data-film\][^{]*img[^{]*\{[^}]*(visibility|opacity|display)/);
});

it('has every next scene of the hero wait as a card with a picture of its own, for a phone and for a wide screen, and no lines', () => {
  const html = renderToString(<Hero />);
  const cards = [...html.matchAll(/data-n="(\d)" data-slot="(\d)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  // The scene that is on is last in the row, the one after it first.
  expect(cards).toEqual([[0, 6], [1, 0], [2, 1], [3, 2], [4, 3], [5, 4], [6, 5]]);
  for (const s of ['wide', 'tall']) for (const [n] of cards) expect(fs.existsSync(`public/landing/reel/${s}-${n}.webp`), `${s} ${n}`).toBe(true);
  // They are fetched with the film, not with the page.
  expect(html).not.toContain('/landing/reel/');
});
