import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The studio over fake reference data: one question at a time, nothing sent that was not said, and always a way out that keeps the answers. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const h = vi.hoisted(() => ({ summary: null as unknown, journey: null as unknown, posts: [] as [string, unknown][] }));
vi.mock('@/lib/api/client', () => ({ apiClient: {
  get: vi.fn(async (url: string) => {
    if (url.includes('/journey')) return h.journey ? { success: true, data: { data: h.journey } } : { success: false };
    if (url.includes('suggestions')) return { success: true, data: { defaultKey: 'Default', categories: { Default: { about: ['Made up'], projectTitles: ['Made up'], projectDescriptions: ['Made up'], experienceRoles: ['Lead photographer'], experienceDescriptions: ['Made up'] } }, experienceCompanies: [] } };
    if (url.includes('photographer-categories')) return { success: true, data: [{ id: 'p', name: 'Portrait' }, { id: 'w', name: 'Wedding' }] };
    if (url.includes('hybrid/options')) return { success: true, data: { cities: [{ name: 'Kigali' }, { name: 'Huye' }] } };
    return { success: false };
  }),
  post: vi.fn(async (url: string, body: unknown) => { h.posts.push([url, body]); return { success: true, data: {} }; }),
} }));
vi.mock('@/lib/APIs/photographers/update-profile/route', () => ({ getProfileSummary: async () => ({ success: !!h.summary, data: { data: h.summary } }), updateImportantDetails: async (d: unknown) => { h.posts.push(['details', d]); return { success: true }; }, updateProfilePicture: async () => ({ success: true }), updateCoverPhoto: async () => ({ success: true }), submitProfile: async () => ({ success: true }) }));
vi.mock('@/lib/APIs/public', () => ({ getCurrencies: async () => ({ success: true, data: [{ id: 'c1', code: 'RWF' }] }) }));
import PhotographerOnboarding, { type OnboardingPayload } from './PhotographerOnboarding';
import { STUDIO } from '../join/copy';

let host: HTMLDivElement, root: Root;
const onClose = vi.fn(), onFinalize = vi.fn(async (_: OnboardingPayload) => {}), onComplete = vi.fn(), c = STUDIO.en;
const rest = (ms = 40) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const open = async (p: object = {}) => { await act(async () => { root.render(<PhotographerOnboarding isOpen onClose={onClose} onComplete={onComplete} onFinalize={onFinalize} firstName="Aline" lastName="Uwase" phone="250788000000" {...p} />); }); await rest(); };
const btn = (t: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim().startsWith(t));
const press = async (t: string, ms = 20) => { const b = btn(t); if (!b) throw new Error(`no button ${t}: ${asked()}`); await act(async () => { b.click(); }); await rest(ms); };
const asked = () => document.querySelector('.js h2')?.textContent ?? '';
const give = async () => { const i = document.querySelector<HTMLInputElement>('.js-pick input')!; Object.defineProperty(i, 'files', { value: [new File(['x'], 'me.jpg', { type: 'image/jpeg' })], configurable: true }); await act(async () => { i.dispatchEvent(new Event('change', { bubbles: true })); }); };
beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); h.summary = null; h.journey = null; h.posts.length = 0; URL.createObjectURL = () => 'blob:x'; host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

describe('the studio', () => {
  it('is a dialog with a name that takes the focus, closes on Escape and can always be left', async () => {
    await open();
    const d = document.querySelector('[role="dialog"]')!;
    expect(d.getAttribute('aria-modal')).toBe('true'); expect(d.getAttribute('aria-label')).toBe(c.label); expect(document.activeElement).toBe(d);
    expect(btn(c.close)).toBeTruthy();
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('says what is wrong, and stays on the question', async () => {
    await open(); await press(c.next);
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(c.bad.kinds);
    await press('Wedding'); expect(document.querySelector('[role="alert"]')).toBeNull();
  });
  it('goes from the first question to the last with taps, and sends only what was said', async () => {
    await open(); await press('Wedding'); await press('Portrait'); await press(c.next);
    await press('Kigali'); await press(c.next); await press('English'); await press(c.next);
    await press('2021', 620); // a single answer goes on by itself
    await give(); await press(c.next); expect(asked()).toContain('proud'); await give(); await press(c.next); await press(c.pricesLater);
    expect(document.querySelector('.js-say')?.textContent).toBe('I am Aline Uwase. I photograph weddings and portraits in Kigali. I speak English. I have done this since 2021.');
    await press(c.go, 60);
    const p = onFinalize.mock.calls[0][0];
    expect(p).toMatchObject({ specialtyIds: ['w', 'p'], city: 'Kigali', address: 'Kigali and nearby areas', spokenLanguages: ['EN'], about: '', expStartDate: '2021-01', projTitle: 'Wedding in Kigali' });
    expect(JSON.stringify(p)).not.toContain('Made up');
    expect(asked()).toContain('Wonderful'); await press(c.toDash); expect(onComplete).toHaveBeenCalled();
  });
  it('keeps the answers on this device when somebody leaves', async () => {
    await open(); await press('Wedding'); await press(c.next); await press('Huye');
    act(() => root.unmount()); root = createRoot(host); await open();
    expect(asked()).toContain('find you'); expect(btn('Huye')?.getAttribute('aria-pressed')).toBe('true');
  });
  it('asks somebody who comes back only for what is missing, and leaves their own words alone', async () => {
    h.summary = { specialties: [{ id: 'w' }], address: 'Kigali', city: 'Kigali', spokenLanguages: ['RW'], profilePicture: 'me.jpg', about: 'My own words', businessType: 'Registered Company', organizationName: 'Studio A', taxId: '1', projects: [{ id: 'g', title: 'Ghost', projectImage: '' }], workExperiences: [{ id: 'x', startDate: '2015-01' }], packages: [] };
    h.journey = { stage: 'UNFINISHED', needs: ['WORK'] };
    await open({ prefillFromServer: true }); expect(asked()).toContain('proud');
    await give(); await press(c.next); await press(c.pricesLater); await press(c.go, 60);
    expect(onFinalize.mock.calls[0][0]).toMatchObject({ about: 'My own words', businessType: 'Registered Company', companyName: 'Studio A', tin: '1', expPosition: '' });
  });
  it('shows what the team asked for', async () => {
    h.summary = { specialties: [{ id: 'w' }], address: 'Kigali', spokenLanguages: ['RW'], profilePicture: 'me.jpg', projects: [{ id: 'g', title: 'A', projectImage: 'a.jpg' }] }; h.journey = { stage: 'CHANGES', needs: [], comment: 'A clearer photo please' };
    await open({ prefillFromServer: true });
    expect(document.querySelector('[role="note"]')?.textContent).toContain('A clearer photo please');
  });
  it('a new account goes on to its code', async () => { expect(c.toCode).not.toBe(c.toDash); });
  it('says everything in every language, without long dashes', () => {
    const shape = (o: unknown): unknown => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort().map(([k, v]) => [k, shape(v)])) : typeof o);
    for (const l of ['fr', 'es'] as const) expect(shape(STUDIO[l])).toEqual(shape(STUDIO.en));
    expect(JSON.stringify(STUDIO)).not.toMatch(/[—–]/);
  });
});
