import fs from 'node:fs';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FEATURE_LIST, FEATURE_PATHS, featureBySlug } from '@/lib/features/list';
import { alternates, hasOwnAddress, pathLocale } from '@/lib/i18n/paths';
import { isServerPage } from '@/lib/seo/serverPages';
import Dial, { toward } from './Dial';
import { featureMetadata } from './server';
import TryIt from './Tries';
import { ALL } from './words/all';
import { SHORT } from './words/short';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en' }) }));
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });
const show = (x: ReactNode) => act(() => root.render(x));
const text = (q: string) => host.querySelector(q)?.textContent;
const press = (name: string) => act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === name)!.click());
const fill = (q: string, value: string) => act(() => {
  const el = host.querySelector<HTMLInputElement>(q)!;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});

const L = ['en', 'fr', 'es'] as const;
const flat = (x: unknown): string[] => (typeof x === 'string' ? [x] : typeof x === 'function' ? [String((x as (n: number) => string)(4))] : x && typeof x === 'object' ? Object.values(x).flatMap(flat) : []);

describe('the eight features', () => {
  it('have an address in each language, and their text is in the first answer', () => {
    expect(FEATURE_PATHS).toHaveLength(9);
    for (const p of FEATURE_PATHS) {
      expect(hasOwnAddress(p), p).toBe(true);
      expect(pathLocale(`/fr${p}`)).toBe('fr');
      expect(alternates(p, 'es').canonical).toBe(`/es${p}`);
      for (const a of [p, `/fr${p}`, `/es${p}`]) expect(isServerPage(a), a).toBe(true);
    }
    for (const f of FEATURE_LIST) { expect(featureBySlug(f.slug)).toBe(f); expect(fs.existsSync(`public${f.photo}`), f.photo).toBe(true); }
  });
  it('have their own title and description in each language, short enough for a search result', () => {
    const seen = new Set<string>();
    for (const l of L) for (const f of FEATURE_LIST) {
      const m = featureMetadata(f.slug, l), t = String(m.title), d = String(m.description);
      expect(seen.has(t) || seen.has(d), `${l} ${t}`).toBe(false); seen.add(t); seen.add(d);
      expect(t.length, t).toBeLessThan(66); expect(d.length, d).toBeLessThan(170); expect(d.length, d).toBeGreaterThan(110);
    }
  });
  it('are written in full in the three languages, without long dashes', () => {
    const shape = (x: unknown): unknown => (Array.isArray(x) ? x.map(shape) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x);
    for (const l of L) {
      expect(shape(ALL[l])).toEqual(shape(ALL.en)); expect(shape(SHORT[l])).toEqual(shape(SHORT.en));
      expect([...flat(ALL[l]), ...flat(SHORT[l])].join(' ')).not.toMatch(/[–—]|amoria connek/i);
    }
  });
});

describe('the dial', () => {
  it('goes the short way round', () => {
    expect(toward(0, 7)).toBe(-1); expect(toward(-1, 0)).toBe(0); expect(toward(9, 3)).toBe(11); expect(toward(6, 1)).toBe(9);
  });
  it('holds every scene and its link, and shows the chosen one', () => {
    show(<Dial />);
    expect([...host.querySelectorAll('.fd-scene a')].map((a) => a.getAttribute('href'))).toEqual(FEATURE_PATHS.slice(1));
    expect(text('.fd-scene[data-on] h3')).toBe('Book Creators');
    press('Sell Moments'); expect(text('.fd-scene[data-on] h3')).toBe('Sell Moments');
    act(() => { host.querySelector('.fd-disc [aria-pressed="true"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); });
    expect(text('.fd-scene[data-on] h3')).toBe('Digital Memory Book');
    expect(host.querySelectorAll('.fd-scene:not([inert])')).toHaveLength(1);
  });
  it('does not offer the page one is on', () => {
    show(<Dial first="live" here="book" />);
    expect(host.querySelector('a[href="/features/book-creators"]')).toBeNull();
    expect(text('.fd-scene[data-on] h3')).toBe('Live Streaming');
  });
});

describe('something to try', () => {
  const real = { people: [], slugs: {}, explore: [] };
  it('the price tag follows the slider', () => { show(<TryIt id="sell" t={ALL.en.try} real={real} />); fill('input[type=range]', '12000'); expect(text('.fy-tag')).toBe('RWF 12,000'); });
  it('the card says what is written, and only a wedding looks like a wedding', () => {
    show(<TryIt id="wishes" t={ALL.en.try} real={real} />);
    fill('textarea', 'Be happy'); expect(text('.fw-card p')).toBe('Be happy');
    press('Conference'); expect(host.querySelector('.fw-card')!.getAttribute('data-kind')).toBe('conference');
  });
  it('the pages of the book turn both ways', () => {
    show(<TryIt id="memory" t={ALL.en.try} real={real} />);
    const turned = () => host.querySelectorAll('[data-turned]').length;
    press('Next page'); expect(turned()).toBe(2); press('Page before'); expect(turned()).toBe(1);
  });
  it('says the right number of photos for each guest', () => {
    show(<TryIt id="find" t={ALL.en.try} real={real} />);
    for (const g of ['The dancer', 'The singer']) { press(g); expect(host.querySelectorAll('[data-me]')).toHaveLength(4); }
    expect(text('[role=status]')).toContain('4 photos');
  });
});
