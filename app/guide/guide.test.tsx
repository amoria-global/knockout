import fs from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { alternates } from '@/lib/i18n/paths';
import { isServerPage } from '@/lib/seo/serverPages';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const who = vi.hoisted(() => ({ user: null as { customerType: string } | null, calm: false, phone: false }));
vi.mock('next/dynamic', () => ({ default: () => () => null }));
vi.mock('../providers/LanguageProvider', () => ({ useLanguage: () => ({ locale: 'en' }) }));
vi.mock('../providers/AuthProvider', () => ({ useAuth: () => ({ user: who.user }) }));
vi.mock('../components/navbar', () => ({ default: () => null }));
vi.mock('../landing/hooks', () => ({ useCalm: () => who.calm, useSeen: () => true }));
import { aim, CLOSE, reading, ring, through, travel } from './camera';
import { GUIDE_COPY, NOTES } from './copy';
import Guide from './Guide';
import { guideMetadata } from './server';
import { boxOf } from './spots';
import { IDS, picture, TOURS, WHO } from './tours';
import { voiceFor } from './voice';

let host: HTMLDivElement, root: Root, asked: string[] = [], fails = false;
beforeEach(() => {
  vi.useFakeTimers(); localStorage.setItem('ck-theme', 'light'); who.user = null; who.calm = false; who.phone = false; asked = []; fails = false; window.history.replaceState(null, '', '/user/guide'); Element.prototype.scrollIntoView = vi.fn(); Element.prototype.animate = vi.fn(() => ({ cancel() {} })) as unknown as Element['animate']; Element.prototype.getAnimations = () => [];
  window.matchMedia = ((q: string) => ({ matches: q.includes('max-width') && who.phone, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800); vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
  globalThis.Image = class { naturalWidth = 0; set src(v: string) { asked.push(v); } decode() { return fails ? Promise.reject(new Error('gone')) : Promise.resolve(); } } as unknown as typeof Image;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.restoreAllMocks(); });
const pass = async (ms: number) => { for (let k = 0; k < ms; k += 100) await act(async () => { await vi.advanceTimersByTimeAsync(100); }); };
const show = async () => { await act(async () => root.render(<Guide />)); await pass(100); };
const label = (t: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${t}"]`)!;
const press = (b: HTMLButtonElement) => act(async () => b.click());
const word = (t: string) => press([...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes(t))!);
const now = () => host.querySelector('.gd-step h2')!.textContent, screen = () => host.querySelector('.gd-world img:last-child')?.getAttribute('src') ?? '';
const en = GUIDE_COPY.en.tours;

describe('a tour', () => {
  it('plays by itself from the first button to the real page', async () => {
    await show(); expect(now()).toBe(en.photos.steps[0][0]); expect(screen()).toBe(picture('home', 'd', 'en', 'light'));
    await pass(3800); expect(host.querySelector('.gd-spot')).not.toBeNull(); await pass(16500); expect(now()).toBe(en.photos.steps[1][0]); expect(screen()).toBe(picture('mirror', 'd', 'en', 'light'));
    await pass(100000); expect(host.querySelector('.gd-end a')?.getAttribute('href')).toBe('/user/find-my-photos'); expect(host.querySelector('.gd-spot')).toBeNull();
  });
  it('waits when it is paused, and then goes on at a press of the circled button', async () => {
    await show(); await press(label('Pause')); await pass(30000); expect(now()).toBe(en.photos.steps[0][0]);
    await press(label('Press here to go on')); await pass(700); expect(now()).toBe(en.photos.steps[1][0]); await press(label('One step back')); expect(now()).toBe(en.photos.steps[0][0]); expect(label('One step back').disabled).toBe(true);
  });
  it('plays the same tour again when it is chosen again, and after its end', async () => {
    await show(); await pass(4000); await word('Find my photos'); await pass(20400); expect(now()).toBe(en.photos.steps[1][0]);
    await pass(100000); await word('Once more'); await pass(20400); expect(now()).toBe(en.photos.steps[1][0]);
  });
  it('waits while somebody points at the notes', async () => {
    await show(); await pass(3800); const note = host.querySelector('.gd-more')!; expect(note.textContent).toContain(NOTES.en.photos.notes[0][0]); expect(note.textContent).toContain(NOTES.en.photos.need);
    const over = (type: string) => act(async () => { const e = new MouseEvent(type, { bubbles: true, relatedTarget: document.body }); Object.defineProperty(e, 'pointerType', { value: 'mouse' }); note.dispatchEvent(e); });
    await over('pointerover'); await pass(40000); expect(now()).toBe(en.photos.steps[0][0]); await over('pointerout'); await pass(16500); expect(now()).toBe(en.photos.steps[1][0]);
  });
  it('fills the whole window, and Escape gives the page back', async () => {
    await show(); await word('Make it bigger'); expect(host.querySelector('.gd-show[data-big]')).not.toBeNull(); expect(document.documentElement.style.overflow).toBe('hidden');
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); }); expect(host.querySelector('[data-big]')).toBeNull(); expect(document.documentElement.style.overflow).toBe('');
  });
  it('goes one step with the arrow keys', async () => {
    await show(); await press(label('Pause')); const key = (k: string) => act(async () => { host.querySelector('.gd-ctl')!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
    await key('ArrowRight'); await pass(700); expect(now()).toBe(en.photos.steps[1][0]); await key('ArrowLeft'); await pass(700); expect(now()).toBe(en.photos.steps[0][0]);
  });
  it('moves nothing by itself for people who asked for less motion, and still shows every step', async () => {
    who.calm = true; await show(); await pass(30000); expect(now()).toBe(en.photos.steps[0][0]); expect(host.querySelector('.gd-spot')).not.toBeNull(); await press(label('Next step')); await pass(200); expect(now()).toBe(en.photos.steps[1][0]);
  });
  it('says when a screen did not come, and tries again', async () => {
    fails = true; await show(); expect(host.querySelector('.gd-lost')).not.toBeNull(); fails = false; await word('Try again'); await pass(200); expect(host.querySelector('.gd-lost')).toBeNull(); expect(screen()).toContain('home-d');
  });
});

describe('which tour', () => {
  it('opens the one in the address', async () => { window.history.replaceState(null, '', '/user/guide#book'); who.user = { customerType: 'Photographer' }; await show(); expect(now()).toBe(en.book.steps[0][0]); });
  it('begins with the own work of somebody who is logged in', async () => { who.user = { customerType: 'Photographer' }; await show(); expect(now()).toBe(en.ready.steps[0][0]); });
  it('changes with a press, and the address keeps it', async () => { await show(); await word('I organize'); expect(now()).toBe(en.plan.steps[0][0]); await word('Go live'); expect(now()).toBe(en.air.steps[0][0]); expect(window.location.hash).toBe('#air'); });
  it('shows a phone to a phone, in its own words, and a computer to whoever asks', async () => {
    who.phone = true; await show(); expect(screen()).toBe(picture('home', 'p', 'en', 'light')); expect(host.querySelector('.gd-step p')!.textContent).toBe(en.photos.steps[0][2]);
    await word('Computer'); await pass(200); expect(screen()).toBe(picture('home', 'd', 'en', 'light'));
  });
});

describe('the camera', () => {
  const places = [[0, 0, 0.1, 0.05], [0.9, 0.9, 0.1, 0.1], [0.4, 0.4, 0.5, 0.6], [0.32, 0.02, 0.09, 0.05]];
  it('never looks past the picture, and always has the button in view', () => {
    for (const d of ['d', 'p'] as const) for (const b of places) { const c = aim(b, CLOSE[d]), v = through(b, c); expect(c.x).toBeLessThanOrEqual(0); expect(c.x).toBeGreaterThanOrEqual(1 - c.z - 1e-9); expect(c.y).toBeGreaterThanOrEqual(1 - c.z - 1e-9); expect(v[0]).toBeGreaterThanOrEqual(-1e-9); expect(v[0] + v[2]).toBeLessThanOrEqual(1 + 1e-9); expect(v[1] + v[3]).toBeLessThanOrEqual(1 + 1e-9); }
  });
  it('draws a whole circle inside the screen', () => { const p = ring([0.9, 0, 0.1, 0.05], 800, 500); expect(Math.min(...p.map((x) => x[1]))).toBeGreaterThanOrEqual(0); expect(Math.max(...p.map((x) => x[0]))).toBeLessThanOrEqual(800); expect(Math.hypot(p[0][0] - p[56][0], p[0][1] - p[56][1])).toBeLessThan(30); });
  it('moves the pen from where it is to where it must be', () => { const t = travel([0, 0], [100, 50]); expect(t[0]).toEqual([0, 0]); expect(t[t.length - 1]).toEqual([100, 50]); });
  it('gives slow readers time', () => { expect(reading('Short one')).toBe(2400); expect(reading('word '.repeat(30).trim())).toBeGreaterThan(9000); });
  it('reads with a voice of the device where there is one', () => { const far = { lang: 'fr-FR', localService: false }, near = { lang: 'fr_CA', localService: true }; expect(voiceFor([far, near], 'fr')).toBe(near); expect(voiceFor([far], 'es')).toBeUndefined(); });
});

describe('the sixteen tours', () => {
  it('have words, a picture and a place for every step, in each language, on both screens', () => {
    expect(TOURS.map((t) => t.id)).toEqual([...IDS]); expect(new Set(TOURS.map((t) => t.who))).toEqual(new Set(WHO));
    for (const l of ['en', 'fr', 'es'] as const) for (const t of TOURS) {
      expect(GUIDE_COPY[l].tours[t.id].steps, `${l} ${t.id}`).toHaveLength(t.steps.length);
      for (const [scene, spot] of t.steps) for (const d of ['d', 'p'] as const) {
        const b = boxOf(scene, d, l, spot), at = `${scene} ${spot} ${d} ${l}`; expect(b, at).not.toBeNull(); expect(b![0] + b![2], at).toBeLessThanOrEqual(1.01); expect(b![1] + b![3], at).toBeLessThanOrEqual(1.01); expect(Math.min(...b!), at).toBeGreaterThanOrEqual(-0.01);
        for (const th of ['light', 'dark'] as const) expect(fs.existsSync(`public${picture(scene, d, l, th)}`), picture(scene, d, l, th)).toBe(true);
      }
    }
  });
  it('say for every step what is good to know, and what one needs before, with the rules of the Help Center', () => {
    for (const l of ['en', 'fr', 'es'] as const) {
      for (const t of TOURS) { const m = NOTES[l][t.id]; expect(m.need.length, `${l} ${t.id}`).toBeGreaterThan(10); expect(m.notes, `${l} ${t.id}`).toHaveLength(t.steps.length); for (const x of m.notes) expect(x.length).toBe(2); }
      const s = JSON.stringify(NOTES[l]); expect(s).not.toMatch(/[–—]|Amoria|KYC/); const b = NOTES[l].book.notes; expect(b[5][1]).toMatch(/7.*3.*7.*3/); expect(b[7].join()).toMatch(/7.*7/); expect(NOTES[l].join.notes[2][0]).toContain('5'); expect(NOTES[l].join.notes[4][0]).toContain('24');
    }
  });
  it('show every way to earn, with the shares and days the server works with', () => {
    expect(TOURS.filter((t) => t.who === 'earn').map((t) => t.id)).toEqual(['sell', 'shelf', 'bind', 'tickets', 'invite', 'payout']);
    for (const l of ['en', 'fr', 'es'] as const) {
      const n = NOTES[l], w = GUIDE_COPY[l].tours; expect(n.sell.notes[4].join()).toMatch(/70.*60/); expect(n.sell.notes[2][0]).toMatch(/1920.*1080/); expect(w.invite.steps[0][1]).toMatch(/70.*90/); expect(n.invite.notes[0][0]).toMatch(/75.*10.*80.*20.*85.*30.*90.*40/); expect(w.tickets.steps[4][1]).toContain('3'); expect(n.bind.notes[3][0]).toContain('7');
      // Money for extra photobook photos has no owner on the server yet, so nothing here may promise it.
      expect(JSON.stringify([w.bind, n.bind])).not.toMatch(/extra|supplément|en plus/i);
    }
  });
  it('stand in the page in words before anything runs', () => { const html = renderToString(<Guide />); for (const t of Object.values(en)) for (const s of t.steps) expect(html).toContain(s[0].replace(/&/g, '&amp;')); });
  it('promise only what our rules say', () => {
    for (const l of ['en', 'fr', 'es'] as const) { const s = JSON.stringify(GUIDE_COPY[l]); expect(s).not.toMatch(/[–—]|Amoria Connekyt|KYC|instant|100 ?% (secure|garanti)/i); expect(GUIDE_COPY[l].tours.book.steps[6][1]).toContain('48'); expect(GUIDE_COPY[l].tours.book.steps[7][1]).toContain('3'); expect(GUIDE_COPY[l].tours.live.steps[5][1]).toContain('90'); expect(GUIDE_COPY[l].tours.join.steps[2][1]).toContain('6'); }
  });
});

describe('its address', () => {
  it('has a title and a description that fit, in three languages, and is drawn on the server', () => {
    for (const l of ['en', 'fr', 'es'] as const) { const m = GUIDE_COPY[l].meta; expect(m.title.length).toBeLessThan(62); expect(m.description.length).toBeLessThan(172); expect(guideMetadata(l).alternates).toEqual(alternates('/user/guide', l)); }
    expect(isServerPage('/user/guide')).toBe(true); expect(fs.existsSync('app/[lang]/user/guide/page.tsx')).toBe(true);
  });
  it('is where the old Photographer Guide leads', () => { const s = fs.readFileSync('next.config.ts', 'utf8'); expect(s).toContain('{ source: "/user/photographer-guide", destination: "/user/guide", permanent: true }'); expect(fs.existsSync('app/user/photographer-guide')).toBe(false); });
});
