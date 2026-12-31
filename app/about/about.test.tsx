// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => '/user/about', useSearchParams: () => new URLSearchParams() }));
vi.mock('../components/navbar', () => ({ default: () => null }));
vi.mock('../components/footer', () => ({ default: () => null }));
import { LanguageProvider } from '../providers/LanguageProvider';
import About from './About';
import { ABOUT_WORDS } from './copy';
import { apart, between, seen, sunAt, turn } from './earth';
import { CITIES, clock, dayThere, distance, KIGALI, midnight, said } from './Fall';

describe('the Earth', () => {
  it('has its sun where it really stands', () => {
    // At noon UTC the sun is near Greenwich, in June over the Tropic of Cancer and in December over that of Capricorn.
    const june = sunAt(Date.UTC(2026, 5, 21, 12)), december = sunAt(Date.UTC(2026, 11, 21, 12)), march = sunAt(Date.UTC(2026, 2, 20, 18));
    expect(june.lat).toBeCloseTo(23.4, 0); expect(december.lat).toBeCloseTo(-23.4, 0); expect(Math.abs(march.lat)).toBeLessThan(.6);
    expect(Math.abs(june.lon)).toBeLessThan(2); expect(Math.abs(december.lon)).toBeLessThan(2); expect(Math.abs(march.lon + 90)).toBeLessThan(3);
    // Noon in Kigali: it stands over the same line as the city.
    expect(Math.abs(sunAt(Date.UTC(2026, 11, 30, 10)).lon - KIGALI.lon)).toBeLessThan(2);
  });
  it('shows a place where it lies, and knows its far side', () => {
    const v = { x: 100, y: 100, r: 50, lon: KIGALI.lon, lat: KIGALI.lat }, at = seen(v, KIGALI);
    expect(at.x).toBeCloseTo(100); expect(at.y).toBeCloseTo(100); expect(at.z).toBeCloseTo(1); expect(seen(v, { lon: turn(KIGALI.lon + 180), lat: -KIGALI.lat }).z).toBeCloseTo(-1);
    expect(seen(v, { lon: KIGALI.lon + 20, lat: 0 }).x).toBeGreaterThan(100); expect(seen(v, { lon: KIGALI.lon, lat: 30 }).y).toBeLessThan(100);
  });
  it('draws the shortest line', () => { const b = CITIES[0], m = between(KIGALI, b, .5); expect(apart(KIGALI, m)).toBeCloseTo(apart(KIGALI, b) / 2, 1); expect(between(KIGALI, b, 1).lat).toBeCloseTo(b.lat, 3); expect(turn(190)).toBe(-170); });
});

describe('the clocks', () => {
  const seven = midnight(Date.UTC(2026, 11, 30, 9)) + 19 * 36e5;
  it('say what a show at seven in Kigali is elsewhere, and on which day', () => {
    expect(new Date(seven).toISOString()).toBe('2026-12-30T17:00:00.000Z');
    expect(clock(seven, 'Africa/Kigali', 'en').replace(/\s/g, ' ')).toBe('7:00 PM'); expect(clock(seven, 'America/Toronto', 'en').replace(/\s/g, ' ')).toBe('12:00 PM'); expect(clock(seven, 'America/Toronto', 'fr')).toBe('12:00');
    expect(dayThere(seven, 'Australia/Sydney')).toBe(1); expect(dayThere(seven, 'Europe/Brussels')).toBe(0); expect(dayThere(midnight(seven), 'America/New_York')).toBe(-1);
  });
  it('know every city in every language', () => { for (const w of Object.values(ABOUT_WORDS)) for (const c of CITIES) expect(w.names[c.id]).toBeTruthy(); });
});

describe('the way down', () => {
  it('only ever comes nearer, and says it as people do', () => {
    let last = Infinity; for (let p = 0; p <= 1; p += .01) { const d = distance(p); expect(d).toBeLessThanOrEqual(last + 1e-6); last = d; }
    expect(said(2e7, 'en')).toBe('20,000 km'); expect(said(1800, 'en')).toBe('1.8 km'); expect(said(88, 'en')).toBe('88 m'); expect(said(.6, 'en')).toBe('60 cm');
  });
});

describe('the words', () => {
  const flat = (o: unknown): string[] => (typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(flat) : o && typeof o === 'object' ? Object.values(o).flatMap(flat) : []);
  it('are complete in three languages, without long dashes', () => {
    const shape = (o: unknown): unknown => (Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o); expect(shape(ABOUT_WORDS.fr)).toEqual(shape(ABOUT_WORDS.en)); expect(shape(ABOUT_WORDS.es)).toEqual(shape(ABOUT_WORDS.en));
    for (const w of Object.values(ABOUT_WORDS)) for (const t of flat(w)) expect(t).not.toMatch(/[—–]/);
  });
  // The old page said "47+ cities", "1.2K+ creators", "broadcasting from 12 cities right now" and showed the earnings of somebody who does not exist.
  it('claim no numbers of people or cities', () => { for (const w of Object.values(ABOUT_WORDS)) expect(flat(w).join(' ').replace(/2025/g, '')).not.toMatch(/\d/); });
  it('are all in the page the server sends', () => {
    const html = renderToString(<LanguageProvider><About /></LanguageProvider>);
    for (const t of ['Born in Kigali', 'Amoria Connekyt started as an answer', 'Our mission', 'Trust', 'Those who celebrate', 'EVA Plaza']) expect(html).toContain(t);
    for (const h of ['/user/find-my-photos', '/user/photographers', '/user/events', '/user/contact_us', 'userType=Photographer', 'tel:+250788437347']) expect(html).toContain(h);
    expect(html).toContain('<h1');
  });
});

it('is light: every picture is there, and what a phone loads first weighs less than 600 KB', () => {
  const kb = (n: string) => { const f = `public/about/${n}.webp`; expect(existsSync(f), f).toBe(true); return statSync(f).size / 1024; };
  expect(['earth', 'lights', 'clouds', 'earth-still'].reduce((a, n) => a + kb(n), 0)).toBeLessThan(600);
  for (const m of (readFileSync('app/about/About.tsx', 'utf8') + readFileSync('app/about/Fall.tsx', 'utf8')).matchAll(/\/about\/([a-z-]+)\.webp/g)) kb(m[1]);
  for (const n of ['kigali', 'dance', 'smile']) { expect(kb(n)).toBeLessThan(260); expect(kb(`${n}-t`)).toBeLessThan(140); }
});
